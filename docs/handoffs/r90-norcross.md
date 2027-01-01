# R90 · Norcross join at R16

Refs #1309 · Track owner · 31 December 2026 · Base `ccc7e3472`

[Before](../log/r90-norcross/before.jpg) · [After](../log/r90-norcross/after.jpg) · [Camera](https://atlanta.solomon.io/?view=city&clean&q=low&cam=1394,-6500,-64,51,245&t=2026-12-29T12:00:00-05:00)

**Architect review, 31 December.** The coarse ribbon’s six segments would cut corners relative to the running profiles. Use all seven and eight running segments instead. Both Low rail passes share the same section builder and assign each segment to just one pass. The permanent portion extends to each first bridge exit, z −6605.82 and −6605.68. Close detail still adds ties and the onward rails. R16 can therefore suppress nearby strip detail without erasing the two mains at the cut. No train path, height sampler, terrain cut or pack input changes.

**Product design review, 31 December.** At 245 m an 85 mm stroke broke into dashes. The resident marks are 200 mm wide on the same 1.435 m centres. The R16 yard legs 874902967, 874902978, 874902979 and 886365920 fade into a fixed verge tint over the final eight metres of z. Way 874902980 already meets 886365920 at z −6491.26, before the fade. The scenery legs still have no model north of the seam. Do not imply a surveyed stop with a bumper. At close range the raised outlines can remain visible. The existing terrain still shows through part of the Low ballast edge.

## Checks

The camera build uses the R89 release data and marked overlay `c6285d53` with fresh transport and ground bakes. West Low, 1440 × 900, 2027-03-30 18:02:22 UTC, camera `1000,-6900,0,53,540` returning to z −6400. The selection peaked at 102,471,789 of 102,760,448 bytes (97.725 of 98 MiB), 1,493,605 triangles and 214 draws. The renderer reached 83 programs. The Low ribbon charge rises from 336 to 396 triangles (+5,760 bytes), with no new draw, texture or program. No ceiling changed.

[Low crossings](../log/r90-norcross/low-crossings.jpg) · [High crossings](../log/r90-norcross/high-crossings.jpg)

The sheets show three instants each at the fixed join camera. The checks step the simulation clock from before the cab enters until the last car centre crosses. Counts are visible car poses in the scene, including cars outside the crop. Red and Gold run on the adjacent MARTA pair. Both keep six cars each way. The scheduled Crescent keeps nine on NS Main 1 and illustrative freight keeps 18 northbound and 16 southbound on Main 2. Times are UTC on 29–30 December 2026 and 2 January 2027.

Refresh the transport bake, build with the single GA 400 owner’s marked release overlay, check West and the crossing views again on the combined candidate, and redeploy. No independent strip repack or pin change for the rail work.
