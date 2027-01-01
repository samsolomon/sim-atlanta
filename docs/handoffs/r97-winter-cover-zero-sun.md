# R97 · Winter loading cover, zero-sun shadows, northern railway slices and Lenox bus access

Live 1 January 2027 at 17:27 Atlanta time. The release coordinator reported
1,049 matching public assets, 28 live trains, 144 live buses and no exceptions.
Worker `2fb17b2d-3843-4f10-8d30-540983695afa`, rollback R96
`6a90c88e-8b19-4b72-987e-b98fd283b3cb`.

**Built from main.** Release head `56b25d4e16b63540617ddc14a8d9c894513bffa0` is R96
(`f90746c00`) plus #1642, #1617, #1648, #1651 and #1653. #1655 (paving colour in the
loading cover) merged after the pin and is not in R97. `pnpm data:bake` ran before
both marked production builds.

**Candidate verified.** Two marked production builds matched across 1,051 files
(60 assets, 1,344 Wrangler entries). Manifest SHA-256
`821977cdaffeadbfc6e73b119000c0c7e04da4a35810eac3bfb1bc03110c24be`. The worker bundle
`3f6b2e41fbf0556f9ad0f6072f8e21ddbb4a78b8d0b57b9cbd4e8616956e67ec`, the road pin
(`strip.hash` `8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074`),
the rail timetable (`60cc648f`), the bus timetable (`b7858c94…5030`) and the ground
bake ID (`765642cbe36f7e70`) are unchanged. The transport bake ID moved from
`acab890c961a057c` to `357e1eab31f00b9b` (code and print headers and Low header
padding only). Against R96: 12 added, 12 removed, 257 changed (`index.html`,
`square-board.html`, 253 share pages and both downtown transport bakes). Two new
modules: `sun-shadow-gate.ts` and `lenox-bus-roads.ts`. The R16 proof passed
(`verifiedR16()` true, `packedR16` on). The highway cars of #1617 are in the
source but the production module list excludes `freeway-traffic.ts` and
`freeway-paths.json`: **the highway switch is off for visitors.**

## What shipped

| PR | Main commit | Change |
|---|---|---|
| #1642 | `f9fb2bdc6` | The Lenox timetable bus access at East Paces Ferry is indexed, so Follow no longer freezes at that road gap (part of #1630) |
| #1617 | `c30e202ff` | High's highway cars carry on past x 1820 into Buckhead; off for visitors |
| #1648 | `dd4685fdc` | The loading cover takes the City season's ground colour, so winter no longer opens on summer green (#1647) |
| #1651 | `5a242c408` | The City shadow map is not redrawn while the sun is at zero (one initialisation pass is allowed at boot and after a restored context) |
| #1653 | `56b25d4e1` | The northern railway assembly is cut into 8 ms slices ahead of the strip uploads; output arrays are byte-identical to the unsliced build on both tiers |

## Checks

**Real draws, desktop** (camera-test build, 1440 × 900, clear, 30×, 12 January,
highway switch off, three runs, the peak real WebGL draws after arrival at R16; the
fixed winter row of #1596 is the 18:00 pair):

| Tier and state | Real draws, three peaks | Max | Ledger peak |
|---|---|---:|---:|
| High 17:30 sun up | 224, 210, 210 | **224** | 217 |
| High 18:00 sun at zero | 145, 150, 150 | 150 | 217 |
| Low 17:30 sun up | 159, 157, 160 | 160 | 214 |
| Low 18:00 sun at zero | 94, 94, 93 | 94 | 214 |

All 12 runs mounted R16, drew a North Line train and held 60 fps. The 224 is one
settled frame, four over the 220 stop (98 shadow, 10 post, 116 scene draws). The
cause is the scratch depth prewarm drawing beside the main shadow redraw, measured
by isolating the real WebGL calls; the fix is #1658 in R98. The ledger does not
count the shadow pass, so it read 217 throughout (#1654).

**Phone** (A16 Low, single runs, R96 as control where a pair is named):

- **Brookwood cold** (30.5 °C): Ready 6.846 s, Station 12.381 s, R16 23.492 s, all 13
  mounted 46.252 s, worst gap 333.4 ms, 42 northWay slices, longest 27.1 ms. Three-run
  medians before the merge: R96 6.482 / 12.915 / 22.866 / 48.181 s, 522.2 ms; main
  `dd4685fdc` 6.677 / 11.473 / 22.453 / 46.661 s, 700.1 ms.
- **Downtown** (30.3 °C): first frame 5.848 s, Ready 6.920 s, worst gap 666.7 ms
  (R96 633.4 and 655.7 ms, R95 700.0 and 711.1 ms).
- **West return**, ready mark to R16: R97 23.824 s (61.3 fps, worst 133 ms), frozen R96
  22.596 s (62.3 fps, 111 ms) in one pair, +1.228 s; the release-time R96 run read
  23.866 s.
- **Route 23, Follow through the Lenox cover** (trip 897-55200, 9 January 15:35:42): Follow
  kept in 4,028 of 4,028 sampled frames; under cover 7.440 to 42.950 s; the bus shows
  before and after and is hidden under the cover with its timetable label intact; largest
  camera step 0.392 m.
- **Wide winter view** (31.6 °C): Ready 6.496 s, Upper 10.318 s, R16 far 15.239 s, S3 31.639 s,
  S2 31.924 s, worst gap 266.5 ms (R96 published 35.2 and 35.5 s); cover checked at 9.7,
  15.8, 23.1 and 45 s: muted winter ground, no summer green.
- **Evening** (Low, 18:00 at 30×, 16 s after R16): R97 69.7 fps, worst 67 ms at 33.5 to
  33.6 °C; R96 65.8 fps, worst 78 ms at 33.6 °C.

**Desktop context loss** (frozen production build, Low, forced loss and restore): both
clocks restore in 64 to 69 ms and the scene returns on the first restored frame; at
18:00 the zero-sun gate allows the first shadow map after the restore and then
suppresses later ones, and the first daylight frame after a clock jump draws a fresh map
before colour.

**Pixels.** #1651 against its merge base `c30e202ff`: eight matched pairs (Low and High
at 17:30, sunset, 18:00 and 23:00) had zero differing RGBA8 pixels of 1,296,000. The
first-light frame at sunrise was identical; the longest frame gap at sunrise was 83 ms
on Low and 84 ms on High against 100 and 133 ms before.

## Known limits (release notes)

1. **High sun-up is over 220 in one frame** (224 at 17:30). The fix is #1658, measured
   at 211, 211, 211 on the desktop; it ships in R98.
2. **High context loss is not measured.** The probe could not induce a loss from the strip
   opening and is queued at the exact West pose; only Low is checked.
3. **Every phone row is a single run** on one A16 at 30 to 34 °C. West is the only row
   slower than R96 (+1.228 s, one pair). Downtown's worst gap, 666.7 ms, is now the longest
   freeze left and is far from the 300 ms goal; the Downtown warm-up (#1657, #1645) is next.
4. **The wide view helps only an untouched direct link.** A visitor who opens Armour Yard,
   moves and zooms out keeps `mosaic.touched`, and the far rows still wait for all backfill;
   the wide-row PR #1656 and a follow-up for the touched camera are R98.
5. **The 12 of 13 mounted Low desktop row at route:r16 is a harness window**, not a missing
   mount: at 6× throttle R16 was still building slices at 87.7 s, after the 40 s sample; on
   frozen R95 and R96 unthrottled R16 mounts in 75 s on a desktop. A harness-only patch is
   proposed.
6. The highway switch (#1652) stays off until it has run on top of #1658.
7. The 14.6 m step at the Morosgo to Piedmont turn remains (#1641), and the High phone tier
   is still unmeasured for the loading changes (#1646).
8. The paving-colour change for the loading cover (#1655, #1649) is on main but not in R97.

## Build log

R97 shipped the fix for a winter loading cover that opened on summer green, cut the
real-draw peak at sun zero from 219 to 225 to 145 to 150 on High by not redrawing a shadow
map nobody can see, and sliced the last CPU geometry build that froze Brookwood for 700 ms
(now 333 ms on the phone). What surprised us: the #1596 "late rows" theory for the winter
evening spike was wrong in the end. Counting the actual WebGL calls showed a scratch depth
camera drawing 12 colour and 12 depth calls, leaving 216, which the ledger cannot see; and
the 12 of 13 mounted row we feared was a broken release turned out to be a 40-second sample
window at 6× throttle. Both lessons are measurement ones: count calls, not objects, and check
the harness window before the build.
