# Strip Follow across R16

Opening track owns `samsolomon/opening-strip-follow` (Refs #1309, #1514).
The opening and phone checks depend on this. Bake 3 can proceed independently.

With the strip enabled, Red and Gold use the existing FollowHold when a trip
overtakes the strip load. A southbound cab can enter R16 before its centre.
Seek the backing directly while the camera still has the Buckhead detail
ticket. The backing request has no camera callback. Follow samples the
current trip anew on release, with the same 48 m/s simulated limit and
one-second ramp as #1515.

Before the through line is ready, prepare the R16 path in slices with
Brookwood. When far R16 shows, place all cars on that path with the
existing inferred bed profile. Detailed rails supply wheel contacts on
arrival. The validated through line takes over both forms on publication.

## Evidence and open gate

32 focused tests passed across opening, r16-follow and follow-hold. Removing
the hold produced first steps of 170 and 174 m instead of 0.0456 m in
100 ms in the fixed-target cases. Disabling the far mount left three of
six cars at the seam in both directions. These are unit fixtures.

After the Studio phone gate, compare b91f0b2b7 and the candidate with
the same strip pin and December 29 feed in camera-test mode. Run
`node web/src/city/tiles/strip-follow.replay.mjs CAMERA_TEST_BUILD REPORT_DIR`
once per build under the performance lock. Inspect every trace at z −5700
and −6500, north and south, High and Low. Both runs use 1× time. The slow
case applies 4× CPU and 150 ms latency, 200000 B/s down and 93750 B/s up
after staging the scene. Check successful publication, continued trip
identity, car zero, camera motion and the far-to-detail swap. Report the
maximum frame step and sum of steps ending in each rolling wall second.
A lost trip or a missing crossing invalidates a small displacement result.

Browser traces, matched images, Mac browser suite, performance budgets and
visitor strip-off comparison remain open. No release or switch change.

## Review follow-up

Both directions now share one condition for waiting. Follow must be active
and still need a row that is neither resident nor failed. Southbound uses
the cab and the actual R16 bounds, excluding Brookwood at z −5700. A missing
backing request also returns control to ordinary Follow. The strip no longer
treats all of R16 as a valid aim after the wait ends. All 42 focused tests
passed. Reinstating the old southbound predicate failed seven cases.

The replay now releases both gates and fails on a missing publication.
After the phone gate check the cab and wheelsets close up on Brookwood just
south of z −5700 as far R16 shows and hides. Also follow
`marta:trip:11-48960-20261229` before strip publication from
`/?view=city&clean&east=1&weather=clear&t=2026-12-29T14:01:37-05:00&cam=490,-3025,0,55,360`.
Far uses the bed fallback for wheel contacts. A shape or height change
remains a visual risk until those checks run.
