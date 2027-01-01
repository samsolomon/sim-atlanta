# GA 13 and the S1 paint · 31 December 2026

Refs #1517. Roads owner, branch `samsolomon/ga13-blend` from R86 29809b096. Draft for visual review.

[Low daylight at 150 m](../log/ga13-blend.jpg) · camera `2200,-6500,22,45,150`. Repeat at `2200,-6500,22,47,480` and from `2187,-6500,195,58,150` on Low and High in daylight and at night. The Studio report is `1517-joints`, with `base-shots` and `final-shots` using R86 strip c6285d53. At close range the road edge and ground resolution are still distinguishable.

The skew cut spans two atlas cells. Paint only the last pixel row beneath the tread with source-atop to retain lamp alpha. Spread the markings into their filtered footprint for the final 16 m in z (about 32 m on the road). The elevation guard excludes I-85. Ground paint follows the stripe centres and the dash phases of the packed northbound and southbound sections. Lane counts and positions remain inferred.

The GA 400 overlap at `2702,-7170,22,45,180` joins two sharp surfaces. The white edge changes alignment and the High interior dash run has a gap where packed paint is clipped. The Lenox west exit at `1985,-11144,9,60,215` changes width and edge colour where the two-lane extension meets its wider throat. Those are kit alignment issues. Applying the GA 13 softening there would obscure surviving marks. Keep both as controls for the next kit pass.

Visitor change. Re-run `pnpm data:bake` before rebuilding and deploying the app with the marked strip. The transport fingerprint changes. No new road packet, texture allocation, draw, program, triangle or ceiling. Verify the West return at `1000,-6400,0,53,540` from z −6900.
