# GA 400 bridges and walls · 29 December 2026 · Refs #1244

Branch `samsolomon/ga400-bridges`. Strip only, so visitors see no change.

**What it is.** GA 400 on its bridges over Sidney Marcus Boulevard, I-85, Lindbergh Drive and Creek Walk, with undersides and columns, and the raised road between them. A retaining wall stands wherever the ground steps up beside the road, at stations 1350 to 1750, at Peachtree Road and at Lenox Road. The road's bends are rounded. The Financial Center tunnel comes with its own branch, `samsolomon/afc-strip`.

**The wall tops are ground.** Their backs meet the ground the bake draws to within 0.7 m, which a test holds. They wear their square's own ground paint, so they turn with the season and take snow like the lawn beside them. They load with the near squares only. Free wall ends run down into the bank over at least 12 m, at no more than about 1 in 2.5.

**Price.** The whole GA 400 road is 16,669 triangles on both tiers, up from 14,669. The heaviest touching pair of squares carries 6,469. No programs or textures. The wall tops cost one draw in each near square that has them: squares 0/40/26, 0/40/27 and 0/41/27, so at most two on Low and three on High. Their files are 6, 1 and 10 KB. Everything else joins each square's mesh.

**The gate.** Every bare step now has a wall, so the `unwalled` list is empty. `tile_gate.json` still stops a production strip build until every crossing is drawn.

**Pictures.** [Day](../log/ga400-bridges/day.jpg) and [night](../log/ga400-bridges/night.jpg), Low and High. They were made on a scratch bake together with the Financial Center branch. The photos the walls follow are linked in the [plan](../plans/ga400-bridges.md). There is no photo of the walls at night.

**Seen in the pictures**

- The dark walls first came out beige. Their colour was stored as a screen value, not linear light. A test now holds it.
- Lenox Road and Peachtree Road are still painted across the tracks. Their decks are the next branch, `samsolomon/ga400-decks`.
- The southbound road ends in a square edge at 2712, −7166, on top of the painted road. The I-85 branch carries it on.
- On Low, GA 400 is cut off where the next square is not loaded, for example at x 2200 beside Peachtree Road from 240 m. Low loads the two nearest squares by an existing rule, and past them the road is only painted on coarse ground. This branch does not change that.
- Thin black squiggles lie on the ground beside the I-85 ramps, at Sidney Marcus Boulevard and beside the ramps at Lenox Road. They are ink on sharp folds: at three of these spots neighbouring nodes of the 5 m ground grid differ by 5 to 8.7 m. The I-85 and ramp branches do not remove them. The change needed is to smooth those nodes in the next strip bake, away from roads, tracks and walls.
- The grass behind the wall south of Peachtree Road runs a little way under the corner of the brick building there.

**Estimated:** wall lines, wall tops between survey nodes, and column positions.

**Not checked:** a phone, a moving approach, and draw counts in City.

**Checked:** road, strip and loader tests, the strip audit on a scratch bake, TypeScript, and a build with the strip off. **Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild.
