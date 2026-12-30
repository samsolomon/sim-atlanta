# Red and Gold colour at the detail boundary

Refs #1309. Rail owner. Visitor strip off.

**Architecture review.** Change only the far ballast colour in the shared track, switch and Gold emitters. Preserve every ring, index, edge position and the existing ticket. Check all four sections together. The station regression is isolated in its own commit so the rebased station draft stays byte-identical.

**Product design review.** Use a warm grey between the near web and concrete walk colours. Compare the GA 400 median with a plan and a low view at the Red join. A perspective overlap alone cannot establish a collision. Check the road vertices against the girder underside on the control pin.

## Contact

The [High plan](../log/opening-rail-seam/high-14-plan.jpg) and [High side](../log/opening-rail-seam/high-14-side.jpg) on control 9972984e show a raised crossing. [Low plan](../log/opening-rail-seam/low-14-plan.jpg) and [Low side](../log/opening-rail-seam/low-14-side.jpg) use the same targets. [High at night](../log/opening-rail-seam/high-22-seam.jpg) uses the original seam framing. All clocks were pinned to 29 December 2026.

- At z −9372 the two track centres are at x 2958.62 and 2964.52. Neither 6 m envelope overlaps either road form at that plane.
- Every metre from z −9475 to −9190, intersect the road triangles with that plane and compare their heights inside each 6 m envelope to the signed bed minus 1.45 m. In the overlap the least sampled clearance was 5.61 m on near road geometry and 6.40 m on far. These are samples on the control pin, not structural certification. Repeat on the final road.
- Plan camera 2930,−9372,0,0,300. Side camera 2930,−9372,90,75,180. The contact check covers the join. It does not clear every road end or terrain change.

The solid warm grey replaces the distant brown along both branches. At 728 triangles the distant ribbons retain their outside ballast edges. They have no new parapet geometry. With the station index rebind deliberately removed the new readiness regression failed on a collapsed 228-index range. Restoring the call passed all 44 runtime tests. No train or confidence changes. Rebuild the app and transport bake, then repeat the paired road and terrain checks before release.
