# GA 400 ground inputs · 28 December 2026 · Refs #1244

Step (a) of the road code, on samsolomon/ga400-ground, stacked on PR #1382. **Not baked.** The Studio lead runs the one shared bake.

- **What changed:** `pipeline/scripts/tile_ground.json` (levels), `tile_ground.py` (applies them), one call in `tile_reserves.py`, and `test_tile_ground.py` in the pipeline test list. `pipeline/prototypes/ga400/ground.py` writes the levels.
- **Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild. Visitors see nothing until the strip is switched on.
- **Result in memory, on the Resurgens bake:** [the agreement](../plans/ga400-centreline.md#what-the-one-rebake-must-change) lists the numbers and five differences from the agreed rules.

**For the bake to prove**
- Ground matches [section.csv](../log/ga400-road/section.csv), and `pnpm audit:ground` passes.
- Buildings, trees and lamps beside the cuts still sit on the ground. Their bases are read from it.
- `test_baked_footprint_decisions` has fixed building counts. The mall skip list will change them.
- Join, Lindbergh and Armour Yard stills match today's.

**Not run:** the bake, the full pipeline tests, a build, the strip-off scan, or any render. **Needs an answer:** the track owner on the 5 m reach and the short bridge end, and the road step (c) for walls at Lenox Road.
