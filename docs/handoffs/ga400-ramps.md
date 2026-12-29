# GA 400 ramps · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/ga400-ramps`, on top of `samsolomon/i85-road`. Strip only, so visitors see no change. **It needs a new strip bake,** because it changes the ground table.

**What it is.** The ramps of GA 400 and I-85, drawn with their road by the same kit: 30 mapped ways, 5.8 km. The list is `RAMPS` in `pipeline/prototypes/ga400/mainline.py`. Levels are in `ramps.csv` and `i85-ramps.csv`.

**Price, clearances and what stays painted:** `docs/plans/ga400-bridges.md`, "(d) Ramps, as built". In short, 5,081 triangles for the ramps and no draws.

**The ground.** The steps and bites in the road edges were bare ground standing above the outer lanes. The ground table now has a run for every ramp on the ground, for I-85 and for GA 400 south of z −8885. They only cut.

**The joins.** The kit now shapes both roads together and each pack keeps its own faces. The notch at (2712, −7166) and the crossed edge lines are gone on High, so that end is off High's list. `tile_gate.json` keeps it for Low, where I-85 is paint, and the strip can't open until Low draws I-85 there. The gate also marks the ramp and I-85 under GA 400 as drawn, and the Financial Center lid, which came with that model. Four crossings are left: two for the track owner, and the station footbridge and Norfolk Southern bridge, whose owners are still to confirm.

**At Lenox Road** the ramps now run into the streets of the deck (`arms.py`), which draw the six turn lanes. 215904111 and the first 23 m of 187141950 are drawn there and no longer here. A test holds the levels within 12 cm where they change over.

**Joints.** All 36 ramp joints were looked at from above.
- Five ramps changed lane count in one square step, and seven ends sat wider than the ground paint that carries on from them. All taper now, over 30 to 45 m.
- Four ramps left a dent in GA 400's shoulder where they join, one with a hole through it at (2923, −8084). They are paved, with the edge line moved out.
- The ramps at Lenox Road were flat where the streets are banked, a step of up to 37 cm. Their last 25 m tilt into the street. 15 cm is left at the worst point.
- The open ends of the deck parapets are closed: 12 ends, 24 triangles.

**Which tier draws what.** GA 400, its ramps and the street decks are in every near mesh. I-85 and its three ramps are drawn on High only. Low keeps their old paint in the 512 and 800 px images. High's third and fourth squares wear Low's mesh, so the four I-85 squares carry one more mesh and image for them (`outer` in the strip index, `child()` in `runtime.ts`). That is a commit of its own and can be dropped; I-85 then turns to paint in those two squares.

**Old paint.** The near images now leave it out under every drawn stretch of the two main roads, on the ground too. The paint is 14 m wide and GA 400's two-lane stretches 12, so a dark strip showed on both sides between z −7450 and −8200. GA 13 keeps its paint. So do GA 400's last 25 m at both joins with I-85, where Low has no drawn road; High covers it.

**Pulling back on High.** The drawn roads give way to the painted overview between 2,200 and 3,000 m. Nothing is missing or doubled on either side, out and back, day and night: [stills](../log/ga400-ramps/pull-back.jpg).

**The bake order matters.** GA 400 goes in last, because `strip_road.py` takes it off again for Low. A test runs the bake's own function and then that check.

**What the packer adds to the kit.** Side and end walls where a ramp climbs to a bridge. It takes out guards and lines that would cross another road's lanes, on the main road and on the ramps.

**Rebuild.** As in `docs/handoffs/i85-road.md`, once for each road, then `piers.py` and `drawn.py` in `pipeline/prototypes/ga400/`.

**Pictures:** [day](../log/ga400-ramps/day.jpg) and [night](../log/ga400-ramps/night.jpg).

**Pack size.** The extra mesh and image for the four squares add 2,290,485 bytes, 1,056,254 gzipped, to a pack of 105 MB. Low never fetches them.

**Known open**
- On Low, GA 400 southbound ends square on I-85's paint at (2712, −7166), because I-85 itself is not drawn there. The gate holds the opening for it.
- On Low, Lenox Road's crossing is absent when its squares unload. That is the swap to the small form (`samsolomon/ga400-small-form`), which waits for the change in `strip-road.ts`.

**Not done**
- Where 637254521 joins I-85 its guard turns in with a sharp kink, as the mapped line does.
- No comparison with street-level photos, no phone, no moving approach, no draw count in City.
- No banks are drawn beside the climbs, only walls.
- No cars.
