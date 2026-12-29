# R16 allocation pass · 2026-12-28 · Refs #1378

GC worker owns branch `samsolomon/gc-r16`, code dcca51f3e on 94eece258.
The lead owns the PR and the A16 rerun. Keep #1379 separate.

## Studio evidence

Two untimed fresh Chrome profiles per version. South trace kit (476dde0cb with
45ff273d0 instrumentation), frozen study packets and transport bakes, Low 384 × 636
at DPR 2.8125. The patched study overlaid the changed functions on that source
and kept the kit's bake fingerprint for this comparison only. Warm at (900, −6000),
evict at (1000, −7500), jump to (1000, −6351) and wait for the second mount
and empty pending ledger. This isolates a repeatable remount without the minute
of Follow. CDP sampling interval 16 KiB, both collected-object options enabled.
Values are decimal MB, summed sample estimates across the page including rendering.
Heap is Runtime.getHeapUsage usedSize before and after forced collection at each
boundary. It excludes external backing stores and does not measure a natural GC peak.

| Version | Eviction allocations | Build allocations | Build heap before → after GC |
| --- | ---: | ---: | ---: |
| Kit 1 | 11.14 | 2,707.31 | 334.7 → 119.6 |
| Kit 2 | 9.59 | 2,790.01 | 340.0 → 119.4 |
| Patched 1 | 8.43 | 1,264.55 | 268.3 → 119.2 |
| Patched 2 | 10.93 | 1,291.04 | 278.8 → 119.2 |

Mean build allocation fell 53.5%. Largest baseline self allocations were splitConvex
282.8, next 206.1, gradeSouthboundSteps 172.7, courseSignals 156.0, push 139.3,
clipBy callback 118.5, nearestOnLine 117.8, add 117.0 and tri 112.9 MB.
Eviction was led by fromBufferAttribute 1.79, draw traversal 1.41 and trainsAt
0.67 MB. Patched splitConvex still led at 94.8 MB. No timing claim. Other Studio
jobs shared untimed tickets. CPU logs captured mediaanalysisd, textunderstandingd
and Virtualization.VirtualMachine. The A16 goal under 250 MB remains unverified.

A separate capture traversed the R16 group at the second built mark before upload.
For each unique attribute, index, instance matrix and instance color, record the name,
typed array class, width, normalization, length and SHA-256 of the exact byte view.
All 233 ordered entries matched. Both manifest SHA-256 values were
`593c5b5596b543fa5aff7404fba3f8a0d41bf3ea125cd5aed08cf5efcc936922`.
The parked shot did not trigger a separate near tile. The forced-near and terrain
tests pin hashes from 94eece258, including seams and indices. [High](../log/gc-r16/high.jpg)
at cam=900,-6000,-90,53,540 stayed at 96 programs, 75 draws and 2,798,745 triangles.
Low at the remount stayed at 81 programs, 87 draws and 1,230,236 triangles.

## Release

Strip stays off. Shared terrain, house, line and signal builders run in the main site too.
Near indexing now yields every 4,096 vertices under the frame budget and uses breathe(0)
between slices. Synchronous builds stay synchronous. No feed or worker changes.
Refresh transport bakes with `pnpm data:bake` before rebuilding web/dist and deploying.
The terrain fingerprint changed too. The frozen study is never a release build.

TypeScript and CHECK_STRIP_OFF=1 Vite passed. Focused suite passed 97 tests, with
two downtown far-form checks skipped without staged vignette data.
