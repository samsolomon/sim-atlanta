# GA 400 ramps · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/ga400-ramps`, on top of `samsolomon/i85-road`. Strip only, so visitors see no change. **It needs a new strip bake,** because it changes the ground table.

**What it is.** The ramps of GA 400 and I-85, drawn with their road by the same kit: 30 mapped ways, 5.8 km. The list is `RAMPS` in `pipeline/prototypes/ga400/mainline.py`. Levels are in `ramps.csv` and `i85-ramps.csv`.

**Price, clearances and what stays painted:** `docs/plans/ga400-bridges.md`, "(d) Ramps, as built". In short, 4,758 triangles on Low and High, no draws, and 177 fewer in 0/41/31.

**The ground.** The steps and bites in the road edges were bare ground standing above the outer lanes. The ground table now has a run for every ramp on the ground, for I-85 and for GA 400 south of z −8885. They only cut.

**The joins.** The kit now shapes both roads together and each pack keeps its own faces. The notch at (2712, −7166) and the crossed edge lines are gone, so `tile_gate.json` has no open end left. It also marks the ramp and I-85 under GA 400 as drawn, and the Financial Center lid, which came with that model. Four crossings are left: two for the track owner, and the station footbridge and Norfolk Southern bridge, whose owners are still to confirm.

**At Lenox Road** the ramps now run into the streets of the deck (`arms.py`), which draw the six turn lanes. 215904111 and the first 23 m of 187141950 are drawn there and no longer here. A test holds the levels within 12 cm where they change over.

**What the packer adds to the kit.** Side and end walls where a ramp climbs to a bridge. It takes out guards and lines that would cross another road's lanes, on the main road and on the ramps.

**Rebuild.** As in `docs/handoffs/i85-road.md`, once for each road, then `piers.py` and `drawn.py` in `pipeline/prototypes/ga400/`.

**Pictures:** [day](../log/ga400-ramps/day.jpg) and [night](../log/ga400-ramps/night.jpg).

**Not done**
- Where 637254521 joins I-85 its guard turns in with a sharp kink, as the mapped line does.
- No comparison with street-level photos, no phone, no moving approach, no draw count in City.
- No banks are drawn beside the climbs, only walls.
- No cars.
