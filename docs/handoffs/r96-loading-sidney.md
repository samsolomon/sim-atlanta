# R96 · Faster cold openings and the eastbound Sidney Marcus bus road

Live 1 January 2027 at 15:11 Atlanta time. The release coordinator reported
1,049 matching public assets, 28 live trains, 138 live buses, 60.5 fps and no
exceptions. Worker `6a90c88e-8b19-4b72-987e-b98fd283b3cb`, rollback R95
`891f4620-ba05-428d-8069-1c701f856e4c`.

**Built from main.** Release head `f90746c00395bb25363d4f0bf755f11088f31681` is R95
(`98652dcd8`) plus the #1634 and #1635 documentation, #1636 (eastbound Sidney
Marcus bus road) and #1596 (direct row loading). #1642 (Lenox station access)
merged after the pin and is not in R96. `pnpm data:bake` ran before both marked
production builds.

**Candidate verified.** Two marked production builds matched across 1,051 files.
Manifest SHA-256 `1431d59e0ce25c2fb0e6c49fd94ac2f39a3adee696687c4c6827287a341f21f4`.
The worker bundle `3f6b2e41fbf0556f9ad0f6072f8e21ddbb4a78b8d0b57b9cbd4e8616956e67ec`
is unchanged, as are the road pin (`strip.hash`
`8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074`), the rail
timetable (`60cc648f`) and the bus timetable (`b7858c94…5030`, 2,390,550 bytes).
The ground bake ID stayed `765642cbe36f7e70`; the transport bake ID moved to
`acab890c961a057c` with header changes only. Against R95: 19 added, 19 removed,
257 changed (253 share pages, `index.html`, `square-board.html` and two downtown
transport bakes) and no module changes. The R16 proof passed (`verifiedR16()`
true, `packedR16` on); the eastbound run (27 coordinates, direction 1) is in
`lindbergh-bus-roads-Dt4s9qJK.js` and the direct-row staging cover is in the
bridge chunk.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| #1636 | `bb3c0a911` | Four eastbound Sidney Marcus links join the bus-only road index; 49,787 of 156,892 lost bus-seconds recovered in a three-day replay, no new gaps |
| #1596 | `f90746c00` | Direct rows: Midtown rows load in visible order, the North paint yields to input, and a failed row falls back to normal pacing with Retry |

## Checks (A16 Low, Studio phone, R95 as control, one run each unless noted)

- **Midtown opening with a drag at 12 s** (29.0 °C): drag 364.2 m on R95 and
  361.1 m on R96; worst gap 111.0 and 77.8 ms; frames over 100 ms 1 and 0; Ready
  8.959 and 6.697 s.
- **Downtown openings**: R96 worst gaps 633.4 ms (Ready 6.654 s, last mount
  35.660 s) and 655.7 ms (7.054 s, 35.826 s). The R95 controls read 700.0 and
  711.1 ms. A separate profile run read 689 ms, 199 of 296 gap samples in the
  first-use program check (#1645).
- **Brookwood cold** (30.8 and 30.9 °C, R95 / R96): Station 27.914 / 11.481 s;
  R16 38.276 / 22.302 s. Cost: the last mount is later, 43.553 / 47.900 s
  (+4.35 s), and the worst gap on Brookwood grows from 477.8 to 744.3 ms.
- **West return** (31.1 and 31.5 °C, R95 control first): 29.783 s on R95 and
  23.866 s on R96, worst gap 156 and 133 ms, 55.4 and 61.2 fps, no refusals.
  R95 alone read 24.578 s in the earlier pair, so its spread is 5.2 s; R96 is
  one run, so this row shows no West change.
- **Route 39 eastbound, Follow** (Friday 8 January 17:00, 450 s): the bus stays
  drawn in all 39,493 frames; the old corner held 1.021 s and moved on (R95
  held this bus for about three minutes). Largest steps 14.585 m at +90.84 s
  (the Morosgo to Piedmont turn, #1641), 6.554 m entering and 8.938 m leaving
  Sidney Marcus; inside the run the largest step is 0.348 m and the worst frame
  gap 97.2 ms; longest stationary pose 2.297 s near the stop.
- **Wide view** (Low, cold single page): the east rows S3 and S2 published at
  35.211 and 35.530 s, and no green patch was left in the 45.182 s screenshot.

## Known limits (release notes)

1. The Brookwood freeze and the later last mount above are accepted for the
   16 s earlier Station and R16; both go into the next loading job with #1645
   (goal: no gap over 300 ms in the Downtown, Midtown and Brookwood openings).
2. The High tier on a phone is not measured for #1596: the High main control
   stopped responding twice after Station (#1646), so only the branch's 51.101 s
   is known.
3. The loading cover is still summer green in winter in R96 (#1647); the fix is
   #1648 in the next release.
4. A 14.6 m step remains at the Morosgo to Piedmont turn (#1641).
5. Midtown, Brookwood and West are single runs; only West has an R95 spread.
6. **High West goes over 220 real draws in winter evenings.** The fixed winter
   18:00 row (High, R16 up, North Line trains drawn) read a real-draw peak of
   225 on the R96 head `f90746c00` in one run, and 238 to 241 on later main
   (`c30e202ff`, #1617 in, highway switch off or on) in two runs each, with two
   or three frames per run at 220 or more in the 12 seconds after the view
   settles. The ledger peak stayed at 217 to 218. The ceiling is a budget, not a
   failure point, and R96 stays live; the cause is being counted (the #1596
   covered Midtown row is a suspect, untested). The zero-sun shadow change
   (#1629) is the planned fix for evenings and goes first in R97.
