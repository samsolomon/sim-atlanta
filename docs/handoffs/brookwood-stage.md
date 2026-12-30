# Brookwood Station mount

The Buckhead track owner staged the through connection on `samsolomon/brookwood-stage` from `f50aefe86` (Refs #1309). Both City callers require the strip. Visitors build the local North Line but never run this through projection.

For a ready strip, Brookwood's detached row now yields between GTFS shapes and every 16 projected points. Mount checks the way identity and publishes clipping, R16 visibility, batches and train paths together. An abandoned row never attaches. A later strip opening or a replacement way retains the synchronous connection. Ghost alignment and route learning are unchanged.

## Matched replay on 29 December

The [frame sample](../log/brookwood-stage/frames.json) follows the Low west return in the join budget harness. Both camera-test builds used road pin `9972984e`, timetable `007d62061e45`, a 1440 × 900 viewport and clear daylight on 8 January 2027 at 14:04 EST. Start at `1000,-6900,0,53,540`, wait for strip detail and move to `1000,-6400,0,53,540`. The strip way existed at each Brookwood publication.

| Measurement | [Base f50aefe86](../log/brookwood-stage/before-r16.jpg) | [Staged 921e153f3](../log/brookwood-stage/after-r16.jpg) |
| --- | ---: | ---: |
| Frame interval enclosing the Brookwood area marker | 36.5 ms | 21.2 ms |
| Area marker to a posted MessageChannel callback | 31.3 ms | 16.1 ms |
| Next frame interval | 32.6 ms | 32.4 ms |
| Long tasks covering the marker | 0 | 0 |

One untimed, profiled pass per build. Neither reproduced the original 54 ms long task. The base CPU profile sampled 18.0 ms in synchronous connect in one continuous group. The staged generator accounted for 15.8 ms in two groups separated by a 10.9 ms gap. Frame intervals include rendering and scheduling. The linked stills show the settled R16 target. This pass did not track a particular ghost or consist.

TypeScript and all 17 staged route tests passed. The visitor scan found zero leaks in 44 outputs, and the staged API name and stage label were absent. There is no new top-level import or JSON. Both camera builds ran after grade and bake. The visitor scan itself used stale downtown street bakes, so rebuild those before release.
