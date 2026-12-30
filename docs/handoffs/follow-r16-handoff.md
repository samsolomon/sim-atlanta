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
per update. The limit scales with simulation speed up to 30×. A paused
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

Same cold profile settings on R84 (e6c8e5e8a) and the patched visitor
(da71734e5). Low, slow 4G at 1.6 Mbps with 150 ms latency, 4× CPU,
1× playback. Northbound Gold from Midtown, every rendered frame from
z −3100 to the board exit. One second means a rolling wall-clock window.

| Build | Frames | Largest step | Largest displacement in 1 s |
| --- | ---: | ---: | ---: |
| R84 | 15,037 | 142.40 m | 176.69 m |
| Fix | 14,487 | 3.98 m | 49.92 m |

The limit applies to camera updates. Render timestamps can lag those updates while a row is built.

Holding the ground request at 13:49:33 and advancing to 13:49:55 kept
the target at (373.43, −5267.46). Drag, wheel zoom and Stop each took
control during the hold. A rejected request left the camera in place,
as did keeping it unresolved for another 16.5 seconds.

## Checks

TypeScript, 62 focused tests and the visitor build passed. The strip scan
found zero leaks in 46 outputs. On the Studio, 72 browser tests passed,
none failed and the strip-only road context test skipped without its
candidate app. An earlier concurrent run timed out on April Streetcar.
It passed on the serial rerun.

Both tiers held the northbound target with a delayed row, honored an
explicit reduced-motion Recenter after loading and followed at 30×.
Both followed southbound Gold from R16 to Midtown at 5× after a delayed
link start. The train was back in view in the cold run by 264 seconds.
The browser test now asserts the hold and the paced return. Unit tests
cover failed parents, time seeks and 2 ms of clock jitter at 30×.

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
