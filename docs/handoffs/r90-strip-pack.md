# R90 · GA 400 and I-85 strip pack, Low Norcross join, station cards

Live 1 January 2027 at 01:35 Atlanta time. The release coordinator reported
1,044 matching public assets, live trains and buses, 61 fps and no exceptions.
Worker `8370756a-ccdb-45a3-b933-65bc86b0cfed`, rollback R89
`d7ed7698-3deb-4a07-9c54-87c203e83fa3`.

**Candidate verified.** Source `9e22357b37dc45c93f7d2c938c97076f40ed2390`
(tree `205e262507625c729fb89fea5705afc397aa2f7b`). Two production builds matched
across 1,046 files. Manifest SHA-256
`b76f98e6252d3599cef71e8b6e861b24f5999cd593bd8a50f8c4c1439b5c2d3d`. Road pin
(`strip.hash`) `8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074`,
replacing R89's `c6285d53`. Marker `lenox-v1`, timetable `60cc648f`, unchanged
from R89, so `pipeline/feeds.json` needs no change.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| [#1592](https://github.com/samsolomon/sim-atlanta/pull/1592) | `0a42240b0` | Shared station cards return and Armour Yard is searchable. |
| [#1542](https://github.com/samsolomon/sim-atlanta/pull/1542) | `5579f1f56` | GA 400 ramp columns stand on both drawn ground surfaces. |
| [#1589](https://github.com/samsolomon/sim-atlanta/pull/1589) | `2a8a6c1c2` | I-85's lane marks are restored at the GA 400 merge on High, and Low ends the line at the paint. |
| [#1595](https://github.com/samsolomon/sim-atlanta/pull/1595) | `c226fd50e` | GA 400 bank lamps stand on their banks. |
| [#1600](https://github.com/samsolomon/sim-atlanta/pull/1600) | `7526dc914` | Low carries the Norcross rails through the first bridge and fades the four yard ends. |
| [#1599](https://github.com/samsolomon/sim-atlanta/pull/1599) | `9e22357b3` | Plain I-85's piers sit on the far ground. |

[#1565](https://github.com/samsolomon/sim-atlanta/pull/1565) (modelled Lenox
roads) merged in the same window as a camera-only study and changes nothing
for visitors.

## A16 Low and High rows

Frozen production preview of the pack build (#1590 at `9c6b1264d`, code and
data identical to the release) on the A16. Cold tabs, cache disabled, 384 × 692
CSS px. The pack was rebuilt from main afterwards and is byte-identical.

| Row | Result |
|---|---|
| West | R16 mounted 22.43 s after returning to z −6400. Peak 102,471,525 of 102,760,448 B, 83 programs, 2,180 frames at 62.9 fps, 122 ms maximum gap, no refusals. Plain R89 peaks at 102,466,029 B. |
| Norcross join | Matches the #1600 still. R16 at 36.30 s, settled 88.7 fps, 33 ms maximum gap. |
| Brookwood cold open | Ready 6.25 s, Station 27.25 s, R16 36.75 s, 89.2 fps, 45 ms maximum. The [#1550](https://github.com/samsolomon/sim-atlanta/issues/1550) goal of under 20 s remains open. |
| GA 13 | Matches the approved blend, with the known resolution change. S1 at 27.92 s, 89.1 fps, 33 ms maximum. |
| Crescent crossing | The same nine cars visible in 1,296 of 1,296 frames. Maximum steps 0.0234 m vertical and 1.698 m along the track. No conflicting freight, and 18 freight cars in the control. |
| 10th Street | The eastbound sedan held 2.7499 to 2.7501 m right of the axis at four samples. |
| I-85 merge, day and night, both tiers | Matches the #1589 reference. The #1542 column meets the slope and the #1595 posts stand on both banks. |
| High seam at 150 m | Clean by day and night at City (2734, −7225) and (2701, −7170), against R89: 8 dark specks against 371 in the desktop frames, and peak isolated contrast 9 and 6 by day and 8 and 7 at night against 9 and 13 and 9 and 10. |

## Accepted findings

The read-only Codex review of the combined pack asked for fixes. The release
coordinator accepted all three for R90 with measurements, and they are in
[#1607](https://github.com/samsolomon/sim-atlanta/issues/1607): a Low merge dash
partly under the pavement (no flicker on the A16, R89 shows no more of it), two
thin I-85 seam slits (no light specks at 150 m), and a 13 cm clearance under one
far pier edge near City (3426, −7726). The joined pavement should enter the bake
test in the next road change.

## Timed test:perf

Exclusive run, three rows failed, each the same on plain main or R89:
`low-row1-return` 475 ms against 150 ms (R89: 510 ms), and `low-east-visit` and
`high-east-visit`, which unmount S7 where S6 is expected. Draw counts on the
High board rows match plain main. July `low-east-walk` fails identically on main
and the pack (S2 and S3 never load and R16 stays); the visitor question is
[#1608](https://github.com/samsolomon/sim-atlanta/issues/1608). `low-r16` ran at
477 ms against a 500 ms ceiling.
