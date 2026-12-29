# GA 400 road · 28 December 2026 · Refs #1244

GA 400 road owner on samsolomon/ga400-road from `94eece258`. **Phase 2, measurements only.** No road code, bake, build, render or City change.

- [Centreline, heights, section drawing and rebake change list](../plans/ga400-centreline.md). Data and scripts are in `pipeline/prototypes/ga400/`.
- **Done:** ramp levels, bridge clearances where a public record exists, the ground section, and the list of what the one rebake must change.
- **Main finding:** the 5.7 m rail bank cannot come from the 5 m ground grid without burying the road edge. The track owner has to build it as a mesh.
- **Imagery:** the mapped track midline is within 0.7 m of the aerial images and the roads within about 1.3 m, where they can be seen. The ramps were not compared.
- **Current totals per view:** measured on both tiers. North of the join, Low sits near 760,000 to 785,000 of 1,500,000 triangles. The join has 27,732 left, so GA 400 stays at zero there.
- **Agreed:** all four owners accept the rebake list. The track owner's price already includes the bank (560 triangles) and the deeper track sides.
- **Approved:** the coordinator approved the ground for the rebake with six edits, all now in the plan. New for this owner: walls at the Financial Center and Peachtree, and the tunnel lid up to 303.60 m.

**Not checked:** structural depth at NS and Bynum (no source found), the Gold Line's ground, heap, and anything visual in City. The corrected ground is computed, not baked. No tests cover the prototype scripts.
