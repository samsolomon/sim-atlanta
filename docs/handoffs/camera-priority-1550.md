# Camera row first · #1550 stage 1

Strip owner on `samsolomon/camera-priority-1550`, code 3a67ba9ab on R88 (3a2f94fef). [R89 draft #1581](https://github.com/samsolomon/sim-atlanta/pull/1581). Re-bake data and rebuild the strip bundle before testing or deploying. A stale transport proof makes the larger fallback R16 reservation fail on Low.

The same parents still join in the same order. A failed dependency lets other areas load and keeps the original target for Retry. The existing camera controls own all manual motion. [Brookwood after the reveal](../log/camera-priority/brookwood.jpg).

Both review rounds found failure cases. Repeating a search before Retry now releases background loading too. Chrome verified a failed parent, repeat search, Auburn before Retry and R16 afterwards. With a production strip build in `CITY_STRIP_APP`, the second test checks Lenox detail admission before North and South.

Next is a cold A16 Low check at `cam=1300,-6000,0,55,370`, then Lenox, King, Downtown and a fast drag. Capture resource-end, row-decode, turn-ask or turn-check, turn-grant and mounted with `stripTrace=1` on the diagnostic build. Compare with 44–49 seconds and the 20 second goal. Check the default Midtown opening during the clock sweep. No stage 2 until stage 1 is measured.
