# GA 400 ground inputs · 28 December 2026 · Refs #1244

Step (a) of the road code, on samsolomon/ga400-ground. **Not baked, and waiting for the lead's answers.** The Studio lead runs the one shared bake.

- **What changed:** `pipeline/scripts/tile_ground.json` (levels), `tile_ground.py` (applies them), one call in `tile_reserves.py`, new rules in `tile_strip_audit.py`, and `test_tile_ground.py` in the pipeline test list. `pipeline/prototypes/ga400/ground.py` writes the levels.
- **Post-bake audit:** it required the old median and Lenox portal levels, so it would have rejected the new ground. It now requires every seated node to be no higher than its level and at most 1 m below. Three of its fixed points moved by 0.1 to 0.3 m.
- **Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild. Visitors see nothing until the strip is switched on.

**Needs an answer before the bake**
- Lead: the [seven differences from the agreed rules](../plans/ga400-centreline.md#what-the-one-rebake-must-change). The track owner has accepted the track ones.
- Lead: who draws walls or slopes at Lenox Road (up to 10 m) and at stations 1350 to 1750 (up to 9 m).

**Coarse ground:** it still covers parts of the tracks and roads, by up to 7.7 m. The near road must be drawn only on full-detail squares.

**For the bake to prove**
- Ground matches [section.csv](../log/ga400-road/section.csv), and `pnpm audit:ground` passes.
- Buildings, trees and lamps beside the cuts still sit on the ground. Their bases are read from it.
- `test_baked_footprint_decisions` has fixed building counts. The mall skip list will change them.
- Join, Lindbergh and Armour Yard stills match today's.

**Not run:** the bake, the packed audit itself, the full pipeline tests, a build, the strip-off scan, or any render.
