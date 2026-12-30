# R16 connector paint · 30 December 2026

Road owner on `samsolomon/r16-connector-paint`, based on 6ddbeda2d. Refs #1309.

The R84 visitor build already shows a bright band beside I-85 at
1801,-6360,-23,35,470. R16 draws motorway edges and dividers at a
minimum fraction of a texel. On the far Low map a yellow edge covers
3.4 m and a white dash 2.6 m. The neighbour uses ordinary asphalt.

The coarse R16 pass keeps the same paths but scales marking opacity to
10% on Low and 20% on High. This includes the eight eligible ground
ways and their links across R16, including the curve west of the seam.
Shoulders and asphalt retain their original opacity. Near R16, other
rows, bridge meshes, traffic and the High GA 400 merge remain unchanged.

Visitor and strip builds share this painter. Include `pnpm data:bake`
and a web rebuild in bake 3. Leave R85 at 949490fee. No added triangles,
draws, programs or texture storage.

Recheck both tiers in spring and winter, at 14:04 and 21:11 Atlanta time.
Use 1801,-6360,-23,35,470 and 1800,-6300,22,47,400 for the far texture.
At 1670,-6300,22,47,400 wait for the near row to replace it. Compare the
[wide Low frame](../log/r16-connector.jpg) at 1801,-6060,-20,38,1480.
The separate terrain wedge at the boundary remains with #1507.
