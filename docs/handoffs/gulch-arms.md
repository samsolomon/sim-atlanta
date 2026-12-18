# Gulch upper streets · #1061 · PR 2

The Gulch district worker owns `samsolomon/gulch-arms` from 12092e515. This step brings the reviewed intervals into the terrain bake. Run `pnpm data:bake` and rebuild the site together.

MLK and Centennial share a 325.9 m junction. The arena junction is fitted at 325.45 m NAVD88, 0.75 m below the 2018 observation to ease the climb from the fixed arena ramp. The flat plaza, existing State Farm ramps, lower garage links and held intervals keep their levels. The original eastern MLK profile resumes before Russell. The next district step handles that junction separately.

After integrating 0c3d55bc0, 82 focused tests, the data bake, type check and web build passed. Both native road lint runs pass with the concrete parapet caps. Downtown steps measure 140 m at 10 sites and open edges 500 m at 23 sites. The ground audit completed on both tiers and reports board-wide penetrations. The structural batch is 77,625 triangles on Low and 77,667 on High.

See PR #1120 for the timed measurements and review. The original four July Low runs held 342 MiB after collection and peaked 4 and 6 MiB higher on the branch. One extra allocation comparison saw the peak reverse around the east-s2 mount. The cause remains uncertain. Keep the measured peaks in the review. Wait for the coordinator before merge and the next district step.
