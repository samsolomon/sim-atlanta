# Opening road core · 30 December 2026

Road integration owner, samsolomon/opening-road-core from 949490fee. Refs #1244, #1309.
Port the street run-outs, lane contract and plain I-85 plus pier fixes from d4fbf1131. Keep the current Low buffer limits. Stack the ramp and GA 13 geometry after the helpers deliver their standalone packets. Traffic owns final lane regeneration. Studio owns shared bake 3 and the pin.

Architect review, 30 December. Significant at the Low capacity limit. Preserve the rail owner's write and restore guards when suppressing covered plain indices. Count every fixed tail even with lane paint enabled. Keep the original 26,100 source cap because the final pack fits.

Product design review, 30 December. Significant at 2200,−6500,22,47,480. The strip requests no near squares there on either tier. Require a continuous far I-85 deck and a separate far GA 13 continuation. Check both at night and by day, while loading and settled. Keep the switch off until the second road change and joined checks pass.

## Admission on the opening overlay

I reran the overlay from the same bake 2 input, pin 9972984e. The worst road block starts at 0/41/29. Its ticket went from 15,583 triangles to 15,671 with the ends and 16,143 with plain I-85. Far ground gained 64. Simplifying the median barrier reduced the ticket to 15,989, or 15,461 under the Low camera paint trial. The trial costs 42,006 bytes for intervals. Net change with ground is +470 with full paint or −58 in the trial. Neither number includes GA 13 or ramp links. Repeat on the combined pin.

The mainline source with beds and bank had 26,233 triangles. Using 4 cm vertical and 8 cm horizontal tolerances on the independent median barrier brings it to 25,905. Both tread edges retain their original accuracy. The table still has the same 349 lane records as the tested 90f6eefd set. Its pack hashes follow the new geometry.

Before release run the two kit passes on final ground, check all pier feet again, regenerate lanes and verify the four freeway paths, run the strip bake, repin and rebuild web/dist. The current Low lane paint flag is a camera experiment. The combined release requires a separate admission check and approval.

## Second change, stacked on the core

The road integrator owns samsolomon/opening-road-joins. It takes the GA 13 packets from #1498 and will take the links from #1499. Sharp GA 13 mounts with I-85 and the two distant packets share that swap. A scratch overlay measured +248 road triangles and +8 coarse ground on Low east. The paint intervals now cost 42,741 bytes. Hold for the shoulder correction, approach paint masks, ground checks, both end views and the shared bake. Keep the opening switch off.
