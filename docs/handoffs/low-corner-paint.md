# Low corner paint · 30 December 2026

Refs #1309. Squares owner, branch `samsolomon/low-corner-paint`. Keep the visitor switch off. Refresh the transport bake and rebuild the candidate app with the matched pin. The existing strip already carries the 512 px sheets. No new packet format or server work.

The two closest squares keep their terrain, street lamps, buildings and trees. Where three or four squares come within 400 m, each gets 512 px paint. The other sheets reuse coarse land with the existing ground shader and the same lighting and wetness. Group the remaining atlas faces together first so each extra sheet costs one draw. Preserve each original UV chart until release. The previous selection stays on screen during upload.

On b3b8e590 all 25 matched Low phone views at 384 × 692 settled with the same sharp pair, four painted squares, two extra draws, unchanged triangles and no program growth. Resident savings ranged from 2,151,380 to 2,154,716 bytes. The Peachtree pan from x 1740 to 2300 at z −10445 retained detail on all 606 sampled frames. Exactly at x 1800 only two squares fall inside the radius. The 29 stills show no blank frame. These are desktop simulations of a phone viewport. The extra sheets do not add near buildings or sharpen terrain silhouettes.

[Phone comparisons](../log/low-corner-paint/phone.jpg)

Under exceptional pressure the compact pair takes priority. The bridge checks for room again on a stationary camera and restores the other sheets when the full staging ticket fits. Moving or reclaiming cancels the check.
