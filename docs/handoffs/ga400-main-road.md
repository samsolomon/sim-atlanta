# GA 400 main road · 28 December 2026 · Refs #1244

Step (b), on samsolomon/ga400-main-road, on top of the ground in PR #1387. Both main roads and their median walls, drawn by the unmodified road kit and added to each strip square's own mesh.

![Painted road before, kit road after](../log/ga400-road/mainline-before-after.jpg)
![Night on Low, and from 1,000 m on High](../log/ga400-road/mainline-night-wide.jpg)

**Price, measured in City at 1280 × 800 against the same pack without the road**

| View | Low triangles | High triangles | Draws and programs |
|---|---|---|---|
| Curve, 2860, −9700 | +4,268 | +4,268 | none |
| North, 2540, −10000 | +4,268 | +4,489 | none |
| Straight, 2985, −9250 | +1,970 | +3,807 | none |
| Join, 2000, −6900 | 0 | 0 | none |

9,127 triangles in all, at most 2,298 in one square. The kit's own output was 39,260 with the bridges. Leaving those out, dropping buried undersides and joining straight rows made the difference.

**How to rebuild it**
1. `python pipeline/prototypes/ga400/mainline.py WORLD OUT.json` writes the kit's input from the survey levels and a baked strip world.
2. In `web/`: `GA400_MAINLINE=1 GA400_OUT=KIT ROAD_STUDY=OUT.json pnpm exec vitest run --config scripts/tiles/roads/config.ts` draws it and checks the levels. Run it again with `ROAD_STUDY=OUT.supports.json` to check that the kit's columns stand only under the southern bridges. It also checks that no column stands on a lane below and that no raised stretch goes without one where there was room. They arrive a moment after the road, so this run waits for them. This step packs no columns.
3. `python pipeline/prototypes/ga400/mainline_pack.py KIT-low.json` writes `mainline.json.gz`, which `strip-bake.mjs` adds to the squares. Rebuild it if the road kit changes; nothing detects that by itself.

**Checked:** road level within 6 cm of the survey plus the kit's 12 cm, with no holes; paint at least 2 cm above the road; walls at least 1.89 m from both tracks and none on the rail bank; matching points at every square edge; full packed audit on a scratch pack.

**Left for later steps**
- **(c)** Bridges, and everything south of z −7449, where the road leaves the ground. The tunnel has no median wall yet.
- **(d)** The kit's outer guard runs across the ramp mouths, because the ramps are still paint.
- The far road is still paint. It shows in full only on the nearest squares.

**Deploy:** needs its own strip pack and pin after the ground bake, and a `web/dist` rebuild. Visitors see nothing until the strip is switched on.

**After the shared bake**
- Rebuild the road once from the baked ground and check the result.
- Check that the road meets the ground across the Pine Hills seam, both shoulders, Low and High: `/?view=city&clean&cam=2910,-8100,0,65,180`.

**Not run:** the real bake, a phone, frame times, memory after collection, the ground audit, or a comparison with road photos.
