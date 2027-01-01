# Direct Midtown opening · #1550 stage 2, first step

Strip owner on `samsolomon/direct-rows-1550`, code 1b9fea21b on main 29a07512c. Draft only. [Plan](https://github.com/samsolomon/sim-atlanta/pull/1594).

The first Low A16 run on the R88 release data and road overlay reached Station at 10.575 s and R16 at 28.453 s. The strip was still reserving cover when R16 asked. The follow-up waits for that temporary peak to drain and reduces the backfill allowance. Check coverage, join order, whole trains, draw and step limits on the new head before proceeding to the Downtown overlap or seam split. Re-bake transport data before measuring or deploying.

Held for the frame-time work on main. In the paired A16 Low check the release reached R16 at 40.638 s and the experiment at 21.337 s. The longest gap grew from 355.6 ms to 622.3 ms. A separate frame-by-frame check found a peak of 1,493,545 reserved triangles and 1,445,293 throughout backfill. The review follow-up preserves S7's north-band dependency, failed-row Retry and the footprint of a detached Midtown row. Repeat the phone checks after the frame-time change lands.

Merged main 321d3b964 for the combined loading comparison. The isolated tile study now hooks the opening before either placeholder path and keeps its independent-row helper separate from the strip's standalone flag. Run the combined cold comparison only after CI passes. Main already includes #1603.
