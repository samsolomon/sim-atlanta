# GA 400 bridges and walls · 29 December 2026 · Refs #1244

Branch `samsolomon/ga400-bridges`. Strip only, so visitors see no change.

**What it is.** GA 400 on its bridges over Sidney Marcus Boulevard, I-85, Lindbergh Drive and Creek Walk, with undersides and columns, and the raised road between them. A retaining wall stands wherever the ground steps up beside the road, at stations 1350 to 1750, at Peachtree Road and at Lenox Road. The road's bends are rounded. The Financial Center tunnel comes with its own branch, `samsolomon/afc-strip`.

**Price.** The whole GA 400 road is 16,397 triangles on both tiers, up from 14,669. No draws, programs or textures, because it joins each square's mesh. The heaviest touching pair of squares carries 6,469.

**The gate.** Every bare step now has a wall, so the `unwalled` list is empty. `tile_gate.json` still stops a production strip build until every crossing is drawn.

**Pictures.** [Day](../log/ga400-bridges/day.jpg) and [night](../log/ga400-bridges/night.jpg), Low and High. They were made on a scratch bake together with the Financial Center branch. The photos the walls follow are linked in the [plan](../plans/ga400-bridges.md). There is no photo of the walls at night.

**Seen in the pictures**

- Planted and paved wall tops first came out mint and lavender, and the dark walls beige. Their colours were stored as screen values, not linear light. A test now holds them.
- Lenox Road and Peachtree Road are still painted across the tracks. Their decks are the next branch, `samsolomon/ga400-decks`.
- The southbound road ends in a square edge at 2712, −7166, on top of the painted road. The I-85 branch carries it on.
- The planted top has small ragged spots on its outer edge near 2700, −9930, where the ground comes through.

**Estimated:** wall lines, wall tops between survey nodes, and column positions.

**Not checked:** a phone, a moving approach, and draw counts in City.

**Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild.
