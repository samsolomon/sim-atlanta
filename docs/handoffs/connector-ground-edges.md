# Connector ground edges · 2026-12-14

Owner is the connector-ground-edges worker. Code commits `ba89631f8` and `618174476` on `1198beb2b`. The coordinator owns integration and merge approval. Next, compare the [matched views](../log/connector-ground-edges/) with the separate Civic Center and approach changes before merging. Run `pnpm data:bake` and rebuild the web app for release. No source data refresh.

## Findings

- The northbound branch 9235901 at Spring lies outside the targeted pavement floors. General cut grading has been disabled since release 25. The 5 m DEM carries its stripe onto the bank. The fix limits the bank east of the stripe to keep the upper sidewalk intact.
- The first cap returned to full bank height in 2 m across a 5 m grid. A SW–NE diagonal could span the entire rise. The fix slopes the cap up from the shoulder and runs the diagonals along the cut in 72 cells. At 1 m intervals from z −1550 through −1511, 8 m east of the inferred stripe, maximum vertical deviation from the chord 3 m either side was 5.30 m. Changing the slope alone gave 2.73 m, the diagonal alone 1.82 m and both 0.46 m. Compare [the folded bank](../log/connector-ground-edges/folded-edge.jpg) with [the revised bank](../log/connector-ground-edges/after-edge.jpg) and the [second view before](../log/connector-ground-edges/folded-west.jpg) and [after](../log/connector-ground-edges/after-west.jpg).
- At (370, −1365) the 301.3 m NAVD88 ridge just outside the feeder floor exists before carving. No yield near the ticks changed its height. The new inferred slope caps it at 298.75 m. The underlying return type is unknown.
- Both tiers use the same 60 corrected nodes before tessellation. Maximum lowering is 8.25 m on the steep Spring bank. The maximum midpoint deviation along 9235901 fell from 1.66 to 0.10 m at 2 m intervals with 4 m either side. North-band triangles before street cuts stay at 89,600 on High and go from 63,564 to 63,560 on Low.
- Scanned outer stripes of ground Connector ribbons on both tiers and looked for ridges 10 m outside them. High daylight checks confirmed a pronounced sawtooth at (787, −1077), smaller teeth at (638, 571) and uneven portal edges at (324, 876). No comparable ink ticks were obvious there or at (−337, −4900), (799, −5743) or (45, −2532). The scan flags changes of grade, including valid ramps and seams. These other sites are unchanged.

## Checks

Release tests with CI browser skips, web type check and app build, data bake, both-tier road lint and native ground audit completed. The final lint used the same script with native Chrome graphics flags. The audit reports contacts elsewhere, including north-band asphalt at (238, −1433). Neither repair is a worst site for any layer. None of the three 439abf84 calibration sites is on this grid. No changes to decks, streaming, shaders or budgets.

Matched 1600 × 900 captures use 2026-11-20 at 14:00 and 23:00 Eastern with `cam=407,-1422,68,56,657`. High daylight details use `cam=265,-1540,68,56,165`, `cam=282,-1455,68,56,225` and `cam=374,-1365,68,56,100` with `dev&mindist=20&clean`.
