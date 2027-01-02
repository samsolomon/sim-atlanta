# R98 · Wide-view loading, Downtown warm-up, scratch-depth deferral and High highway cars

Live 1 January 2027 at 19:14 Atlanta time. The release coordinator reported 1,051
matching public assets, 28 live trains, 149 live buses, 59 fps and no exceptions.
Worker `f3ba670d-9289-459f-a298-b9d4d46f32c1`, rollback R97
`2fb17b2d-3843-4f10-8d30-540983695afa`. The no-cars fallback R98b stays staged (below).

**Built from main.** Release head `65c389ddeb7dda6ff561e6bcd7203f23f1b66ae9` is R97
(`56b25d4e1`) plus #1655, #1656, #1657, #1658, #1652 and #1662. Main CI passed on that
commit. `pnpm data:bake` ran before both marked production builds, and
`tools/strip-assets.mjs` was rerun for the repacked cover.

**Candidate verified.** Two marked production builds matched across 1,053 files
(62 assets, 1,346 Wrangler entries). Manifest SHA-256
`3647b5bc63c1a394c2a3a43c278d492b1b0437945132e61b17254670c92f70f5`. The worker
bundle `3f6b2e41fbf0556f9ad0f6072f8e21ddbb4a78b8d0b57b9cbd4e8616956e67ec`, the road pin
(`strip.hash` `8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074`), the
rail and bus timetables and the ground bake ID (`765642cbe36f7e70`) are unchanged. The
transport bake ID moved from `357e1eab31f00b9b` to `cf111d0c7d86fc88` (header values only).
The look moved to `d9631a7e` after the board, east and south style packets were repacked
(ground colours only, in 12 board, 11 east and one south area). Against R97: 45 added, 43
removed, 259 changed. The only module additions are `freeway-traffic.ts` and
`freeway-paths.json`; the highway fleet loads on High only, and the Low guard precedes the
import. Only camera-test builds read the `freewayTraffic=0` override.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| #1655 | `3ea71e929` | Paving samples in the loading cover take the nearby lawn colour, so the dark paving smears east of Piedmont Park are gone (#1649) |
| #1656 | `2635b8178` | A wide direct link shows the visible east rows before the whole backfill (#1647) |
| #1657 | `0862f2fad` | Warm the visible Low colour programs under the opening paper model, stopping on touch, Follow or a 420 ms allowance (#1645) |
| #1658 | `a0e63b944` | The scratch depth prewarm waits while the main shadow redraws, with one caster admitted on the 31st eligible redraw |
| #1652 | `9e1a2132e` | High shows the highway cars past downtown to everyone; only a camera build can turn them off (#1484) |
| #1662 | `65c389dde` | After a drag the visible east rows load between builds once the camera has been still for a second (#1659) |

Docs and tools that merged alongside, not in the build: #1660 (R97 record), #1644 (R95
record), #1637 (stranded-work tool) and #1661 (the `route:r16` row gets a 100 s sample with
the camera flight in the first 40 s, still at 6x).

## Checks

**Real draws, desktop** (marked camera-test build, 1440 × 900, clear, 30×, 12 January, three
runs, the peak real WebGL draws after arrival at R16):

| Tier and state | Real draws, three peaks | Max | Ledger peak |
|---|---|---:|---:|
| High 17:30 sun up | 211, 210, 211 | **211** | 217 |
| High 18:00 sun at zero | 148, 156, 151 | 156 | 217 |
| Low 17:30 sun up | 149, 157, 158 | 158 | 214 |
| Low 18:00 sun at zero | 94, 92, 93 | 94 | 214 |

All 12 runs stayed within 220, mounted R16 and drew a North Line train; the highway fleet was
present in all six High runs and absent in all six Low runs. The 224-draw frame of R97 is gone
(#1658). The ledger still does not count the shadow pass (#1654).

**Phone** (A16 Low, alternating pairs against frozen R97, three pairs each unless noted):

- **Downtown** worst gap median 644.6 to 377.7 ms (R98 runs 377.7, 366.6, 422.3); Ready 7.145 to
  7.143 s.
- **Midtown** worst gap median 322.2 to 355.6 ms (+33.4 ms). **Ready 6.738 to 7.031 s
  (+293 ms), South +56 ms and last mount +347 ms: slower.** The cause is not known yet.
- **Brookwood** (one run, not paired): Ready 6.920 s, Station 12.318 s, R16 24.408 s, all 13
  mounted 48.653 s, worst gap 366.6 ms. R97's single run read 6.846 / 12.381 / 23.492 / 46.252 s
  and 333.4 ms, so R16 and the last mount are later by about 0.9 and 2.4 s.
- **West return**, ready mark to R16, three R97 to R98 pairs: 23.813 to 24.738 s (+0.925 s),
  34.197 to 29.660 s (-4.537 s) and 32.221 to 30.434 s (-1.787 s), at 32 to 34.6 °C. The median is
  1.8 s faster, but West runs swing by about 10 s with heat and order, so the record makes no claim
  either way. No refusals.
- **Direct wide link**: S3 12.750 s and S2 13.209 s, worst gap 355.6 ms (R97 published them at
  about 31.6 s).
- **Touch at Armour Yard, then zoom out to the wide view**: S3 26.074 to 5.045 s, last visible S2
  26.356 to 6.886 s. Worst gap over 43 s 167 to 189 ms.
- **Wide January cover**: the dark paving smears are gone at 9.5, 15.5, 23 and 45 s. One thin
  straight edge beside the lake remains only while the east cover is held.

**High highway cars.** The redone desktop burst (Tuesday 12 January, 2:00 PM card) shows two
I-85 cars moving in opposite directions in each frame; the traffic is small and sparse at
that camera.

## Known limits (release notes)

1. **High on the A16 is untested.** Forced High (17:30, single runs, 0.2 to 0.5 °C apart) did
   not reach R16 in 90 s on either build: at normal speed R97 (cars off) lost Chrome to Android
   low memory at about 59 s after the move, and R98 survived to Brookwood Station at 95.3 s without
   R16; at 30× R97 stopped answering after Brookwood South and R98 reached Station without R16.
   The cars-off build reproduces the kill, so the cars are not required to trigger it; the
   underlying High memory problem stays open (#1646). Phones open on Low.
2. **Midtown Ready is slower than R97** (+293 ms, with South and last mount later). The cause is the
   Downtown warm-up (#1657): on the desktop at 6x, switching it on adds 309 ms to median Ready. A
   Midtown-only 150 ms allowance (instead of 420 ms) is approved as a small R99 change.
3. **Every phone row is a single session on one A16** at 30 to 35 °C; Brookwood is not paired.
4. The after-drag wide rule of #1662 applies to any still camera at 3,000 m or more while sections
   mount, not only to leaving Armour Yard; its timings cover the Armour Yard move, so the other
   openings rely on the phone rows above.
5. **Cars.** High draws the cars for everyone; a visitor on a High desktop gets them. The fallback
   R98b (`be5a29744`, cars off, manifest `e935a154889b68ddf7fa929fb8b6d324d9aa77b5bd4765d2a6593d8758ee76b1`,
   1,051 files) is staged and not shipped; it has no PR and no CI run, so shipping it means merging that
   commit first.
6. The Downtown worst gap, 377.7 ms, is still above the 300 ms goal; Midtown's 355.6 and Brookwood's
   366.6 ms are too. The ledger still omits the shadow pass (#1654).
