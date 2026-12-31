# Strip Follow across R16

Opening track owns `samsolomon/strip-follow-evidence` off #1519 at
`2f2865ed8` (Refs #1309). The Follow gate remains open. The switch stays
off. No bake or visitor change is requested.

## Track before cars

Until detailed R16 or the joined far way arrives, Brookwood draws its
ordinary clipped set at z −5700. There is no separate far car pool.
Unfollowed and followed trains share the same drawing path. For Follow,
calculate cab chainage from the existing station path and consist length.
A six-car cab leads its centre by 59.5 m. Keep seeking the row while the
camera waits on its last supported target, even when the last car vanishes.
The new track takes the current train position. FollowHold ramps up over
one simulated second, caps at 48 m/s and brakes toward the moving cab.
At z −6500 the return trip can still request the backing independently of
the detail ticket. A hold ends on arrival, failure, Stop or leaving coverage.

The prior far mount used the profile plus 0.07 m before the joined rail
existed. The following local probe sampled both wheel lines at ±0.74 m
every metre on the 40 m R16 grid. To isolate the seating correction, it
also ran seatNorthBacking on a copy and excluded the northern rim fan.
These are scene heights and wheel-to-terrain differences, not measured
wheel-to-rail errors. The joined way spans the dip with track.

| Armour Yard sample (x, z) | Wheel datum m | Unjoined terrain m | Seated terrain m | Before seating m |
|---|---:|---:|---:|---:|
| NL 1258.75, −6162.20 | −55.067 | −65.373 | −65.373 | +10.306 |
| NR 1262.14, −6158.56 | −54.950 | −65.252 | −65.252 | +10.302 |
| NR 1240.44, −6128.59 | −54.799 | −54.538 | −55.230 | −0.261 |

## Never-answering requests

The real StripRuntime, Bridge and StripOpening were run with a fake clock.
Neither index fetch resolves, rejects or responds to abort. Selection.replace
races cancellation against preparation. The 8 s deadline applies to each
selection job from its start, not to an entire sequence of jobs or to time
since the cab arrived. On timeout the strip reports failure and ordinary
Follow decides whether the train remains on the board.

| Tier | 7,999 ms | 8,000 ms | Publications | Follow with fix z −6690 |
|---|---|---|---:|---|
| Low | waiting | failed, hold released | 0 | outside |
| High | waiting | failed, hold released | 0 | outside |

## Low accounting

A pre-publication six-car articulated set cost 11,288 body plus 2,736
gear triangles in the probe. That path bypassed NorthBatches. Removing it
adds **zero** triangles to the old Brookwood draw. After publication
north-batches.ts reserves 3 × 14,024 full, 49 × 6 × 64 distant, 14,024
selection and 52 × 2 markers, or 75,016, plus 9,216 way = 84,232.
Bridge.sharedCost charges this. packedLowWayCost replaces the way portion
only, preserving the train allowance. The supplied 504 spare after the
stair roof therefore remains 504 by accounting. There is no new combined
peak measurement. The focused 52-set test drew 18 full cars and 294 distant.

## Checks and pending captures

44 focused tests passed across opening, r16-follow, strip-follow-evidence
and follow-hold. Both directions failed with the previous hold predicate.
Both failed at −6500 instead of −5700 with the previous far mount invoked.
The fixtures cover every visible count from six to zero, a 0.0456 m first
step in 100 ms on release and a subsequent retraction. They do not establish
rendered motion or real wheel clearance.

After explicit phone-gate release, run the candidate's
`node web/src/city/tiles/strip-follow.replay.mjs CAMERA_TEST_BUILD REPORT_DIR`
under the Studio lock on matched camera-test builds with the December 29
feed and identical pin. Compare pre-#1519, #1519 and the fix. Record max
frame step and sum of steps ending in each rolling wall second. Check car
zero, successful publication and trip continuity. The slow run applies 4×
CPU and 150 ms latency, 200000 B/s down and 93750 B/s up after staging.
A lost trip or missing crossing invalidates a small motion result.

| Edge | Direction | Tiers | Clock and network | Before / after frame and rolling second |
|---|---|---|---|---|
| −5700 | north and south | Low and High | 1× normal and throttled | pending |
| −6500 | north and south | Low and High | 1× normal and throttled | pending |

Capture matched, captioned close views on both tiers before track, on
joined far track and after detail. Compare body and wheel heights at fixed
train times, including the reported 0.4 m NR sink risk at 1240.44, −6128.59
and the NL dip. Verify no unsupported car, hop, sinking or whole-set pop.
Check Brookwood with far ground shown and hidden, followed and unfollowed
against R84. Follow `marta:trip:11-48960-20261229` from
`/?view=city&clean&east=1&weather=clear&t=2026-12-29T14:01:37-05:00&cam=490,-3025,0,55,360`.
Mac browser suite, performance and visitor comparison also await the gate.

## City wiring regression

A fresh Follow while the cab is clipped frames the foremost car whose
centre remains on Brookwood. It uses the existing drawn status, consumes
the preset once and leaves the catch-up ramp armed. If the strip fails,
a pending R16 request can keep the trip active. The camera now waits for
rails even when the ground alone would accept the target.

46 focused tests passed. The real WebGL regression in
`web/tests/strip-follow.test.ts` needs a December 29 camera-test build.
Run it with `CITY_STRIP_APP` set after the Studio gate. It observes City's
actual Gold cab flag, seeks during a hold, skipped framing before track
arrives, and bounds with pending permission isolated. It also checks a
new Follow from downtown, failed publication with a pending row, and the
return to a moving camera on detailed track. The browser case and four
individual wiring reversions remain unrun during the gate.
