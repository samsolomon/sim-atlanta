# Open Brookwood directly · #1550 stage 2

Strip owner · plan only · awaiting approval. Target Station near 11 s and R16 near 20 s.

A16 Low, cold Chrome, cache off, `cam=1300,-6000,0,55,370`, #1581 `291cbbe7f`. R88 release data and road overlay `c6285d53`, with transport rebaked for the head. Times are ms from navigation. Every queue grant came within 1 ms of asking.

| Row | Request | Queue | Build start | Build end | Elapsed |
|---|---:|---:|---:|---:|---:|
| North pair | 5823 | 6279 | 6279 | 9797 | 3518 |
| Midtown South | 9810 | 9903 | 9903 | 13027 | 3124 |
| Central | 13037 | 13136 | 13136 | 15506 | 2370 |
| Upper | 15515 | 15576 | 15576 | 18995 | 3419 |
| Brookwood South | 19007 | 19443 | 19443 | 23399 | 3956 |
| Station | 23407 | 23569 | 23569 | 27468 | 3899 |
| R16 | 27547 | 27700 | 28525 | 36873 | 8348 |

**Skip five builds (16,387 ms).** Extend `standsFree` in `sections.ts` to a requested Midtown row or Station. Build against far coverage, reconcile shared buildings and open joins when both sides exist. Pin Station through R16’s rail commit. Recheck the target before publishing, then backfill. Starting at ready (6500 ms) projects Station at 10.6 s and R16 at 20.0 s.

**Downtown can overlap.** City currently builds it first. Station uses its own Brookwood grid and Downtown’s base height (234 m minus manifest scene zero). Only South reads Downtown paint. Supply the base separately if needed. City data to first build (1333–6279 ms) bounds possible overlap at 4946 ms, including shared startup. Leave Downtown landings unchanged.

**R16.** Station to mount took 9413 ms including 229 to the turn, 825 preparation, 8348 build and 11 to publish. A separate A16 replay with yield probes took 10,515 ms from request through mount, split into 146 to decode, 1101 ramp and setup, 5294 row construction, 273 join preparation, 3562 shared buildings, road sides and rails, then 139 to finish.

Keep ground and cuts (3325 ms), visible buildings (170), roads and continuous track (167 for rails) over existing far coverage. Defer trees (58), lights (30) and replacement far detail (84). These are generator step times excluding frame waits, with 470 ms of other work, 4304 total.

**After direct opening**, split the join behind continuous far track and building cover. This adds zero bytes and could move up to 3562 ms off first paint. Keep Follow on joined rails.

**Checks.** Reverse arrivals, fail a parent then Retry, retarget mid-build and follow a train across the join without gaps or duplicates. Keep budgets and R87 camera rules. Repeat A16 Low Brookwood, Lenox, King, Downtown and fast drag against #1581. Verify coverage, free reversal, height steps and no snap back.
