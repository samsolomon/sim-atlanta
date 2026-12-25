# The view across the join

[Matched Low daylight and High night views](comparison.jpg)

Left shows the old coloured parent where no sharp leaf is drawn. Right uses the existing 192 px map and skyline on the same ground. The first pair looks west at x 200, z −9300. The middle pair looks east along the join at x 200, z −6500. The last returns to the first angle at night. Each uses 53° tilt and a 2200 m orbit. The far trees are painted spots. At night the skyline keeps the existing materials, with fewer lights than the sharp foreground.

## What the sweep measures

At each of the 36 leaf centers we sampled 540, 800, 1600 and 2200 m at eight bearings 45° apart. The separate south sweep used x −1000 through 1800 every 400 m and z −5800 through −6500 every 100 m. Both tiers ran the flagged build in Chrome at 384 × 692 CSS pixels and DPR 2.8125. Each stop waited for the requested set and optional work. For a matching control we released the optional forms without moving the camera.

We projected the coarse terrain triangles through the recorded camera matrix onto a 192 × 346 depth grid. Bare area counts the fraction of the full frame where a sample hits a parent with neither a detailed nor a painted replacement. This measures the ground footprint under trees and roofs. It excludes sky and ground outside the strip. An independent check required exactly one visible form for every leaf.

With R16 mounted, 1024 of 2048 south views on each tier included bare ground in the control. The worst was 50.73%. All 2048 views per tier cleared with the new rule. The peak reservations left 2.219 MiB on Low and 28.688 MiB on High. The scripted study now clamps targets to the western, eastern and northern edges of the strip. The normal City build stays unchanged.

## A stationary failure

In an early prototype at x 1000, z −6500 looking east, the first two painted leaves arrived within 18 ms. About 200 ms after the move, a competing east row evicted both and still failed to fit. The camera had no reason to ask again. The final version preserves the original ledger check of the entire eviction plan first. In the repeat trace the east row still failed to fit, but all three painted leaves stayed through the 5.3 s check.

The rule uses the current construction or resident charge, with a 2 MiB reserve. Once R16 mounts, its measured size replaces the estimate and the stopped view gets another opportunity to fill. Each optional leaf pays for its own index so it can leave independently. The board overview still uses its original shared indices and all 36 leaves.

Across the strip, 551 of 1152 controls per tier showed bare ground, reaching 45.39% of the frame. No sampled view retained a bare patch after settling. Peak reservations left 2.515 MiB on Low and 3.756 MiB on High, with 208 and 216 selection draws respectively.
