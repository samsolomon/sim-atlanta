# Norcross through trains

Refs #1558 and #1309. The train worker owns `samsolomon/trains-1558` at
`61e4ab2ec` after the opening track owner restacked on `179fbfe7d`.

The two running profiles use the same chords as the drawn Buckhead rails.
A published strip joins either the detailed R16 railheads or the two ground
mains painted on its far surface. The train clock keeps the same origin during
the swap. Outside the strip the original route and 20-minute freight slots
remain. Through slots last 25 minutes and yield to the scheduled Crescent
before entry. Freight remains illustrative.

Refresh the ground and transport fingerprints and row proofs with
`pnpm data:bake`, then rebuild the web candidate with the protected strip.
No new feed, strip pack, server work or cap change.

## Camera replay on 31 December 2026

The original before and after shots used the protected camera-test strip with overlay `fb9131cc` with `lenox-v1`.
Refresh the release evidence on the final integration pin. In Chrome at
1152 × 720, the seam camera was `1394,-6500,-64,51,245`. The service clock
used the staged timetable. The harness changed the lighting only, so the
clock printed in each still stays at the passage time.

[Before](../log/trains-1558/before.jpg) · [Settled across](../log/trains-1558/across.jpg) ·
[After](../log/trains-1558/after.jpg) · [Settled Follow](../log/trains-1558/follow.jpg)

Read down each sheet for High Crescent, High freight, Low Crescent and Low
freight. Read across for northeast day, northeast night, southwest day and
southwest night. The Crescent clocks were 04:37:17.740 and 13:30:39.715 UTC
on 30 December. Freight used 17:48:20.269 and 18:16:57.208 UTC on 29 December.
All 336 Follow samples stayed drawn and active, including swaps from detailed
to far ground. The same 9, 18 or 16 units remained throughout each crossing.

[Peachtree Hills, West, Lenox Road and the east edge](../log/trains-1558/ends.jpg) show High on
the left and Low on the right. The Lenox walks clip stock and headlamp
pools at the existing rail mouths, while the camera follows the lead under
cover. The far R16 ground has painted rails. Its texture is visibly softer
than the detailed track.

| Tier | Peak charged triangles | Peak charged draws | Peak programs | Peak rendered triangles | Peak rendered draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 1,414,427 | 208 | 83 | 810,875 | 78 |
| High | 2,314,983 | 218 | 98 | 4,597,124 | 169 |

These are maxima from 192 samples per tier in the seam and Follow replays.
The West check at `1000,-6900,-27,43,540` used 82 and 97 programs on the return
visit. Both tiers reached the program limit on the seam circuit.


## Settled comparison and combined capacity

The refreshed across, Follow and ends sheets use the R86 strip `c6285d53`.
Before and after retain the earlier moving replay. The fixed seam held for
12.5 seconds with R16 detail, but the strip stayed on its base texture.
The northbound threshold is 20 m beyond the line in `bridge.move`. At
z = −6545 both tiers acquired strip detail. Peachtree Hills and Lenox
also acquired detail on both tiers. High gained trees and roof details
that the earlier quick captures missed.

Southbound Follow held for 15 seconds with no outstanding strip jobs or
camera target. Both tiers kept the far yard for the Crescent. The freight
had [far R16 on High](../log/trains-1558/high-south.jpg) and
[detailed R16 on Low](../log/trains-1558/low-south.jpg) at the same
`1391.10,-6499.90,-148,26,300` camera. Both kept all 16 freight units.

[Low baseline](../log/trains-1558/r86.jpg) puts archived R86 on the left
and the branch on the right, using the measured Follow camera for each row.
The middle row shows the same triangular bite on the west edge of the grey
ballast just below the yard on both builds. Both have detailed R16 there.
The top row differs in R16 residency. The baseline has no through train.
[Night comparison](../log/trains-1558/lamps.jpg) puts Midtown on the left
and the seam on the right at −64°, 51°, 245 m. Low has no pool in either
view. High has one in both.

The local combination used traffic `5eff5855d`, trains `61e4ab2ec` and
buses `76efc1dac`, with the bus version of both street grid predicates.
All eight spring and winter join-budget passes completed. Independent
strip ledger maxima were 1,494,710 triangles at the spring east return
and 214 draws on West for Low, and 2,533,977 triangles and 218 draws at
spring West for High. West reached 83 and 98 programs. A separate replay
used synthetic bus reports, drawing two at each of Peachtree and Piedmont.

The renderer counters include passes outside that ledger. Low exceeded
1.5 million on five of 6,162 sampled frames, one near the seam and four
in Midtown. The maximum was 1,637,718 triangles and 117 calls at
`1182,-6152,-64,51,245`. The adjacent frames had 632,074 triangles.
High peaked at 4,652,813 triangles and 173 calls independently. These
untimed desktop checks leave the Low transient for release review.
