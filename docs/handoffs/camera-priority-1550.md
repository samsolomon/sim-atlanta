# Camera row first · #1550 stage 1

Strip owner on `samsolomon/camera-priority-1550` on R88 (3a2f94fef). [R89 draft #1581](https://github.com/samsolomon/sim-atlanta/pull/1581). Re-bake data and rebuild the strip bundle before testing or deploying. A stale transport proof makes the larger fallback R16 reservation fail on Low.

The same parents still join in the same order. A failed dependency lets other areas load and keeps the original target for Retry. The existing camera controls own all manual motion. [Brookwood after the reveal](../log/camera-priority/brookwood.jpg).

Both review rounds found failure cases. Repeating a search before Retry now releases background loading too. Chrome verified a failed parent, repeat search, Auburn before Retry and R16 afterwards. With a production strip build in `CITY_STRIP_APP`, the second test checks Lenox detail admission before North and South.

On A16 Low against R88, Brookwood Station improved from 31.95 to 27.47 s and R16 from 41.57 to 36.88 s. The paired Downtown ready median difference was −26 ms despite drift. The R88 road overlay and release inputs were used with a fresh transport bake. See the PR for repeated drag results and [the direct opening plan](https://github.com/samsolomon/sim-atlanta/pull/1594) for the remaining delay.

Deferred and refused dependencies now release the background hold, with a 60 s fallback. R16 far and detailed forms independently read context, so only its ground files preload. Next check the final preload counts and CI before coordinator approval.
