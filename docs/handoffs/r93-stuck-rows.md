# R93 · Low east rows and the R16 handover

Live 1 January 2027 at 09:26 Atlanta time. The release coordinator reported
1,044 matching public assets, 22 live trains, 139 live buses, 60 fps and no
exceptions. Worker `6d93f87c-34e6-4141-b538-f04135d1efaa`, rollback R91
`23784967-b8eb-4725-8c42-990e4d81bc8c`.

**Built from a pull request head, not main.** Main already held #1580
(timetable buses, `72fdc49ee`) when #1618 passed, and the bus work was not
ready to ship. Release head `572e98996e595559f8d910ffb3ba4dca9755cdfa` is the
exact #1618 PR head, cut from `7e8027b2c` (R91 plus documents only), so R93 is
R91 plus the stuck-row fix and nothing else. CI ran on its merge with main, so
the combination with #1580 was tested. #1618 was squash-merged afterwards as
`054b8c81c352145e165eb3ee8fd037d615552ad4`. The main web, pipeline and worker
trees differ from the release head by exactly #1580 (same 29 files, +1,097/−144,
identical patch content), plus 35 documents. Timetable buses ship in R94 from
main.

**Candidate verified.** Two marked production builds matched across 1,046 files
with no `data/ga/bus-timetable.json`. Manifest SHA-256
`8724a01b56096e336db620b5b8255e7fa716162d66c189c38d3186a6e4a0967b`. The worker
bundle `3f6b2e41fbf0556f9ad0f6072f8e21ddbb4a78b8d0b57b9cbd4e8616956e67ec` is
byte-identical to R91's. Road pin (`strip.hash`)
`8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074` and
timetable `60cc648f` are unchanged. The built driver has the packed R16
reservation on (`packedR16` default true), the same as R91. No module changes;
only the two downtown transport bakes changed under data, in their code and
print headers, with identical payload bytes.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| [#1618](https://github.com/samsolomon/sim-atlanta/pull/1618) | `054b8c81c` | The Low camera owns a missing east row until it mounts, fails or the camera leaves; other managed rows wait, far rows yield one at a time, and a refused row retries when the ledger changes. R16 hands over with painted rail published first, so MARTA, Crescent and Norcross cars stay on the track. The strip opening waits up to 15 s for an occupied R16, then fails with Retry as on R91, and retries by itself once when the track clears. R16 stays detailed while the camera is still over it with S1 pending. |

The reviews found and the owner fixed: S2 never evicted, an R16 retry loop, a
camera claim that never expired, a handover that could make the strip opening
fail, and R16 fading under the camera with S1 pending. The last review of the
release head had no findings.

## A16 Low rows

Frozen builds on the A16, cold tabs, 384 × 692 CSS px; starts and temperatures
are in the issue thread. R91 is `321d3b964`.

| Row | R91 | R93 (`572e98996`) |
|---|---|---|
| July east walk | R16 returned at 134.81 s; S3 refused and never mounted | R16 left at 85.09 s and stayed out; S3 mounted at 124.95 s, about 3 s after the camera crossed, and held beside S2. 89.7 fps, p95 11.2 ms, 182.9 MiB peak, 81 programs |
| West return, same session at 29.3 / 29.5 °C | 23.85 s, 245 ms maximum gap | 23.73 s, 122 ms. Identical peaks: 102,520,165 B, 1,305,829 triangles, 83 programs, no refusals |
| Downtown opening at 29.9 / 30.1 °C, one run each | Ready 7.341 s, last mount 37.172 s, 1,011.2 ms maximum gap | 6.778 s, 35.686 s, 600.2 ms |
| Staged Buckhead approach (strip coverage held, so not a natural run) | n/a | A train still occupied R16; "Buckhead couldn't load" with Retry after 15 s; automatic retry 1.43 to 1.53 s after the track cleared, with no tap |

Earlier builds of the same fix also passed the winter east walk (S3 at about
128.8 s, R91 never) and a cold Brookwood load (+0.53 % last mount against R91,
one run each), and the natural Buckhead approach never waited because the cover
was ready before R16 mounted. The first R93 West read of 24.66 s came from a
28.2 °C start against a 26.9 °C control; the same-session pair removed it.

## Still open

- Desktop seven-centre sweeps at July and winter held all nine centres for 12 s.
  All 16 visible refusals showed coloured far form; nine more had white
  backing entirely off screen.
- A July freight swap moved up to 0.265 m in one frame; a smaller pitch or
  height difference remains plausible at a closer matched view.
- #1596 and #1604 (Brookwood loading) take main in, then the final arms with
  four Midtown runs each. #1621 (bus bays), #1620 (Terminal line and creek) and
  #1617 (highway cars, switch off) are not in R93.
