# GA 400 road · 28 December 2026 · Refs #1244

GA 400 road owner on samsolomon/ga400-road from `94eece258`. **Phase 2, measurements only.** No road code, bake, build, render or City change.

- [Centreline, heights, section drawing and rebake change list](../plans/ga400-centreline.md). Data and scripts are in `pipeline/prototypes/ga400/`.
- **Done:** ramp levels, bridge clearances where a public record exists, the ground section, and the list of what the one rebake must change.
- **Main finding:** the 5.7 m rail bank cannot come from the 5 m ground grid without burying the road edge. The track owner has to build it as a mesh.
- **Imagery:** the mapped track midline is within 0.7 m of the aerial images and the roads within about 1.3 m, where they can be seen. The ramps were not compared.
- **Under way:** current totals per view, queued behind the April timed run.
- **Waiting on:** the track owner to accept track sides up to 2.7 m deep, which the smoothed ground needs. Their price already includes the bank (560 triangles).
- **Approved:** the coordinator approved the ground for the rebake with six edits, all now in the plan. New for this owner: walls at the Financial Center and Peachtree, and the tunnel lid up to 303.60 m.

**Not checked:** structural depth at NS and Bynum (no source found), the Gold Line's ground, heap, and anything visual in City. The corrected ground is computed, not baked. No tests cover the prototype scripts.
