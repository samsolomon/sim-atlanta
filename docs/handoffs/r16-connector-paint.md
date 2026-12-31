# R16 connector paint · 30 December 2026

Road owner on `samsolomon/near-connector-paint`, based on #1512 at ebe321b19. Refs #1309.

The R84 visitor build already shows a bright band beside I-85 at
1801,-6360,-23,35,470. R16 draws motorway edges and dividers at a
minimum fraction of a texel. On the far Low map a yellow edge covers
3.4 m and a white dash 2.6 m. The neighbour uses ordinary asphalt.

The first pass (#1512) reduced the far strokes but left a bright pair of
yellow edges when Low loaded the near map. On R16 and East S10 and S11,
scale the incoming opacity by painted width divided by drawn width,
capped at one. The edges are 35 cm, dashes 24 cm and gore bars 45 cm.
Low edges now use about 30% opacity near and 10% far. The 2 m High
backing uses about 21%. Native High keeps its original opaque lines.
The same rule covers motorway links, tapers and the I-20 approaches.
Blend the final 200 m of Summerhill into East S11 and Brookwood Station
into R16. Check Low at 1800,1170,0,30,400 and 893,-5700,0,30,250.
Asphalt, shoulders, bridge meshes and the GA 400 merge are unchanged.

Visitor and strip builds share this painter. Include `pnpm data:bake`
and a web rebuild in bake 3. Leave R85 at 949490fee. No added triangles,
draws, programs or texture storage.

Recheck both tiers in spring and winter, at 14:04 and 21:11 Atlanta time.
Use 1801,-6360,-23,35,470 and 1800,-6300,22,47,400 for the far texture.
At 1670,-6300,22,47,400 wait for the near row to replace it. Compare the
[#1512 wide Low reference](../log/r16-connector.jpg) at 1801,-6060,-20,38,1480.
Check I-20 from 1620,800,100,44,1760. The separate terrain wedge at the boundary remains with #1507.
