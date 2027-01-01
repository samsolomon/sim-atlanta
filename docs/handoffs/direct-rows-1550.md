# Direct Midtown opening · #1550 stage 2, first step

Strip owner on `samsolomon/direct-rows-1550`, code 1b9fea21b on main 29a07512c. Draft only. [Plan](https://github.com/samsolomon/sim-atlanta/pull/1594).

The first Low A16 run on the R88 release data and road overlay reached Station at 10.575 s and R16 at 28.453 s. The strip was still reserving cover when R16 asked. The follow-up waits for that temporary peak to drain and reduces the backfill allowance. Check coverage, join order, whole trains, draw and step limits on the new head before proceeding to the Downtown overlap or seam split. Re-bake transport data before measuring or deploying.

Held for the frame-time work on main. In the paired A16 Low check the release reached R16 at 40.638 s and the experiment at 21.337 s. The longest gap grew from 355.6 ms to 622.3 ms. A separate frame-by-frame check found a peak of 1,493,545 reserved triangles and 1,445,293 throughout backfill. The review follow-up preserves S7's north-band dependency, failed-row Retry and the footprint of a detached Midtown row. Repeat the phone checks after the frame-time change lands.

Merged main 321d3b964 for the combined loading comparison. The isolated tile study now hooks the opening before either placeholder path and keeps its independent-row helper separate from the strip's standalone flag. Run the combined cold comparison only after CI passes. Main already includes #1603.

## 2027-01-01 review on 3c6959b39

The S7 guard moved into `canRequestRow` on main in #1618. Direct R16 now waits when Station publishes before reveal, including the interval before the strip knows its reservation. A failed opening releases R16 without forcing another download. Tests cover both a cold success and a failed fetch. The combined #1596 + #1604 build passed the type check and 619 focused tests, with four skipped.

The stills show the production strip with the R92 road inputs on January 8 at 14:01 Eastern. A second pass held the adjacent ground responses for 5.5 seconds to inspect the exposed edges and pan during backfill. The plinth covered the gap in both tiers. Roads ended at the unfinished edge and joined when the next row arrived. The sampled traffic instance centres stayed off the missing rows. Three six-car MARTA consists and a 22-car illustrative freight remained whole in the northern samples.

| Camera | Low | High |
|---|---|---|
| `?view=city&clean&cam=200,-6100,0,55,1500` | [Station and R16](direct-rows-1550/north-low.jpg) | [Station and R16](direct-rows-1550/north-high.jpg) |
| `?view=city&clean&cam=200,-2900,0,55,1500` | [Midtown Central](direct-rows-1550/middle-low.jpg) | [Midtown Central](direct-rows-1550/middle-high.jpg) |
