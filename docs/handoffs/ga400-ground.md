# GA 400 ground inputs · 28 December 2026 · Refs #1244

Step (a) of the road code, on samsolomon/ga400-ground. **Not baked.** The Studio lead runs the one shared bake. The track owner and the coordinator accepted the [seven differences from the first rules](../plans/ga400-centreline.md#what-the-one-rebake-must-change).

- **Ground:** `tile_ground.json` (levels, written by `pipeline/prototypes/ga400/ground.py`), `tile_ground.py` (applies them) and one call in `tile_reserves.py`.
- **Far ground:** seven squares get their own far mesh so it never covers an open track. 2,342 triangles with the whole strip far. The index gains an optional `far` key per row, read by `runtime.ts`.
- **Strip edges:** every run that leaves the strip now carries on 20 m past its edge, so the last row of ground is corrected and audited too. That covers GA 400 and the Red median in the north, where the survey table ends 8 m short, and Gold in the east. On the Resurgens ground it moves 22 nodes by up to 1 m.
- **Post-bake audit:** it required the old median and portal levels, so it would have rejected the new ground. It now checks every seated node against its level, and the far ground along both branches. Three fixed points moved by 0.1 to 0.3 m.
- **Lindbergh stays byte-identical:** City refuses to open if the ground hashes of squares 0/40/30 and 0/40/31 change. Lowering the row at z −8105 changed the shading of their shared edge, so shading from z −8100 south now stays as it was. The audit checks both hashes.
- **Walls:** the bare steps at stations 1350 to 1750 and at Lenox Road are listed as `unwalled`. Until step (c) empties the list, `candidate.config.ts` refuses a production strip build, and a test fails if `build-flags.ts` turns the strip on. Test modes still build.
- **Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild, with this code and the new packs shipped together. Visitors see nothing until the strip is switched on.

**Checked on a scratch pack** (the Resurgens bake with the new heights written in, not a bake): the packer, the full audit and all 20 strip tests pass. The audit rejects the old ground, and the new ground without the far meshes.

**For the bake to prove**
- **Shading of the far ground, open:** the far bake lowers heights but keeps the full-detail slopes, so a lowered cut may still be lit like the old hillside. Look for a jump in light across the Buckhead cut at `/?view=city&clean&cam=2165,-10530,0,55,1200`.
- Buildings, trees and lamps beside the cuts still sit on the ground. Their bases are read from it, and the scratch pack kept the old ones.
- `test_baked_footprint_decisions` has fixed building counts. The mall skip list will change them.
- `pnpm audit:ground`, and before and after stills of the join, Lindbergh and Armour Yard.

**Not fixed:** the far ground still stands up to 7.7 m above the GA 400 levels. The far road is paint on it. **Not run:** the bake, any render, a phone, the full release suite (CI runs it).
