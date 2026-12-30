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

One untimed, profiled pass per build. Neither reproduced the original 54 ms long task. The base CPU profile sampled 18.0 ms in synchronous connect in one continuous group. The staged generator accounted for 15.8 ms in two groups separated by a 10.9 ms gap. Frame intervals include rendering and scheduling. This pass did not track a particular ghost or consist.

TypeScript and all 17 staged route tests passed. The visitor scan found zero leaks in 44 outputs, and the staged API name and stage label were absent. There is no new top-level import or JSON. Both camera builds ran after grade and bake. The visitor scan itself used stale downtown street bakes, so rebuild those before release.

## Review replay on 30 December

The original stills were early. The green parcel west of the diagonal road varied even on the unchanged base with R16 mounted and no pending target. I repeated the same Low route three times per build in fresh browsers, capturing at roughly 0.7, 6.7 and 8.9 seconds after those conditions held. The linked stills now show the first pair at 8.9 seconds. At full size the slope, strips and wedge match. Thin dark lines beside the road remain on both.

For a check on the parcel, I decoded each JPEG at quarter size and counted pixels with green more than 12 above both red and blue in x 0–156, y 65–163. The early counts ranged from 888 to 2,193 on base and 493 to 3,003 on staged. All twelve later captures fell between 365 and 376.

The west leg of `web/scripts/tiles/join-budget.mjs` now observes the actual way during City load. It checks that `shortTurns` runs while Brookwood is absent from the patch map and the first `setR16` runs once the patch is present. I ran the west leg only at the January replay time. Low and High both produced absent then present. Reverting only `city.ts` to `f50aefe86` and rebaking produced present then present on Low and failed this assertion. A first attempt without rebaking timed out before the check because the transport fingerprint covers city sources.

The untimed Low replay recorded 208 draws, 1,485,203 reserved triangles, 359,718,231 heap bytes after GC and 712,326,705 peak heap bytes from navigation. The peak exceeds the 400 MB target. This wiring check does not establish opening memory compliance.
