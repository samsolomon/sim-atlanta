# Follow across a late R16 · #1514

Rail owner · 30 December · independent visitor fix off 70355720e.
Keep R85 pinned. Rebuild the web bundle for the next release. No feed,
terrain, worker, scene or truth-tier changes.

## Why the camera jumped

The train kept its timetable. The orbit clamp projected the Follow target
onto whatever ground was resident. On a deliberately delayed combined
replay the closest edge flipped from (1279, −5700) to (1800, −6211)
between trip seconds 1570 and 1571. That accounts for the 730 m jump
*before* R16 arrived. In the first cold R84 run the projection instead
ended when R16 arrived, moving the camera 151.98 m in 131 ms.

Keep seeking the train while holding the last valid camera target. The
train can leave view and the card can say so. After arrival the camera
closes the distance at up to 48 m/s at 1×, with at most 100 ms of travel
per update. The limit scales with playback speed. A paused
clock can settle. Reduced motion still needs an explicit framing request.
A failed row falls outside the board. A pending row has no timeout that
would falsely declare the trip lost.

## Reproduction

Use a fresh profile, Low, cache disabled, 150 ms latency, 200000 B/s down,
93750 B/s up and 4× CPU throttling. Open
`/?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=1&q=low&t=2026-12-29T13:57:45-05:00&cam=490,-3025,0,55,360&follow=marta:route:GOLD`.
Read the horizontal target 300 m along the camera direction on each render
while following through z −3100 to the board exit. Compare successive renders and
the displacement from the oldest sample within the preceding second.

R84 (e6c8e5e8a) and the eased visitor (8431a9140) ran with independent
cold profiles on Low at 1×, slow 4G and 4× CPU. We measured every
rendered Follow frame from z −3100 to exit.

| Build | Frames | Largest step | Largest displacement in 1 s |
| --- | ---: | ---: | ---: |
| R84 | 15,031 | 144.52 m | 178.48 m |
| Eased | 14,993 | 1.65 m | 49.07 m |

The 48 m/s cap applies to camera updates. Render timestamps can lag
those updates. The first simulated second ramps from rest to 48 m/s.
As the gap closes the camera sheds only its excess speed, so it ends up
moving with the train.

The train leaves the frame. Times below are wall seconds since navigation.
The last car centre disappeared at 252.21 s. R16 mounted at 256.59 s.
Lead-car lag peaked at 301.62 m. The rear car centre re-entered at
267.13 s, 10.54 s after mounting. That is 14.92 s with no car centre
in frame. An end of the car can be visible sooner. The lead car centre
returned at 276.21 s. The camera came within 8 m of the foremost remaining car at 279.25 s,
22.66 s after mounting. These are viewport projections of the rendered
car centres, independent of the card status.

The original lead car crossed the board edge before the camera reached
its normal trailing distance. Its closest centre was 15.62 m away.
The first remaining car was then 3.36 m from the target.

This run exceeded the roughly seven seconds out of view expected on
slow 4G. The earlier eased run mounted at 255.10 s, with a 245.81 m
peak lag, 8.70 s without a car centre in frame and a 19.90 s catch-up.
The final run mounted 1.49 s later and had a longer recovery. These
measurements count car centres and do not establish the precise moment
the first pixel of a car appeared.

## Checks

TypeScript, 71 focused unit tests, both Studio browser regressions for
Follow across R16 and the visitor build passed. The strip scan found
zero leaks in 46 outputs. The prior full Studio run passed 72 tests
with one strip-only skip. This update reran the two affected browser cases.

The moving-target test checks the distance cap and verifies catch-up at
1×, 5×, 10×, 30×, 60× and 600×. Two tests call the same helper from
z −6499 and −6509. The opening code can call `FollowHold.hold` even when
there is no car fix yet. The strip wiring and far-car placement remain
separate work. No new card text was added.

## Delayed Gold at 30×

We held the R16 ground request, advanced the paused clock from 13:49:48
to 13:49:55 and resumed at 30× as detail arrived. Elapsed wall seconds
from the first detailed frame to each milestone follow.

| Tier | Rear centre in frame | Lead centre in frame | Within 8 m |
| --- | ---: | ---: | ---: |
| Low | 0.284 | 0.614 | 0.767 |
| High | 0.299 | 0.629 | 0.779 |

At 13:49:53 the last car still provided an aim. Switching to the newly
visible lead car used to move the camera 110.68 m on the mounting frame.
It now moved 0 m on that frame on both tiers and eased on subsequent
frames. Both release times have browser regression coverage.

Drag, zoom and Stop took control during the hold on Low. Rejecting the
request or leaving it pending for 16.5 seconds kept the camera still.
Reduced motion on both tiers honoured an explicit Recenter after loading.
The delayed southbound link followed into Midtown on both tiers before
the final tail-to-lead change.

## Separate opening checks

The custom strip replay is diagnostic only. With far R16 ground and no
Buckhead connection, the North Line ended at −5700. Follow went from
car 5 to the timetable centre to car 0. Each change is half of five
23.8 m intervals. The camera hold alone cannot fix that missing track.
The cold northbound trace had already reported a Buckhead load failure
before exiting at −6499. A delayed southbound run from the strip also
lost Follow near −6509 on both tiers. Keep these checks on the opening
branch. Delaying a successful strip preparation held at −6492, then moved
178 m on Low and 182 m on High at release. Use the same hold there too.
