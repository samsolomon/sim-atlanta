# R94 · Timetable buses, the bus bays and a Follow that ends at road gaps

Live 1 January 2027 at 12:05 Atlanta time. The release coordinator reported
1,049 matching public assets, 26 live trains, 142 live buses, 60 fps and no
exceptions. Worker `88ef924d-df7b-4e7d-ac80-ce9c530130ab`, rollback R93
`6d93f87c-34e6-4141-b538-f04135d1efaa`.

**Built from main.** Release head `11aa7ec927b8412dd58ac81e4003f98806e03501`
is R93 plus #1580 (timetable buses), #1621 (bus-bay overlap), #1627 (production
R16 gate) and #1632 (Follow ends at mapped road gaps). A first candidate at
`bd22285bd` was staged without #1632 and held when the phone Follow row failed
(below); it did not ship.

**Candidate verified.** Two marked production builds matched across 1,051 files.
Manifest SHA-256 `2c86e6e318a281862710dbcbeacafbab415d364370b26d3fd74e699370e81cae`.
The worker bundle `3f6b2e41fbf0556f9ad0f6072f8e21ddbb4a78b8d0b57b9cbd4e8616956e67ec`
is byte-identical to R91 and R93. Road pin (`strip.hash`)
`8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074`, rail
timetable `60cc648f` and the bus timetable
(`b7858c94ca59c8b108a89c176d27cdb2c663f1ad40e57be36cbfe8da8d045030`, 19,748
trips, 1,597 patterns, 2,390,550 bytes) are as staged. The built driver has the
packed R16 reservation on (`packedR16` default true); the release check now
fails a build where it is off (#1627). Against R93: 44 added, 39 removed, 259
changed; the only new modules are `web/src/city/tiles/lindbergh-bus-roads.ts`,
`web/src/sched/bay-windows.ts` and `web/src/sched/buses.ts`.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| #1580 | `72fdc49ee` | Timetable buses on the Buckhead strip roads, labelled Timetable (scheduled) and Inferred past the last published date |
| #1621 | `bd22285bd` | Bus bays: a bus that would overlap another at a bay is not drawn (later of two published buses dropped; inferred never hides published) |
| #1627 | `8ce1efb2b` | The strip production build fails when the R16 proof is stale |
| #1632 | `11aa7ec92` | A followed timetable bus with no road for about 2 s ends Follow with "the bus left the mapped bus roads" and a free camera |

## Checks

- **Desktop (frozen `bd22285bd`)**: Lindbergh day and night on both tiers, Bay E
  and Bay F show one bus each; Timetable cards honest; Inferred past 16 April;
  a live bus shows Live with no timetable copy beside it; fallback to Timetable
  in 168.9 s and back to Live in 4.8 s after the feed returned; zero unexpected
  console errors. Three-day sweep on the build's own bus file: zero bay
  overlaps and zero half-metre clearance violations (longest hidden interval
  900 s on Friday and 720 s on Saturday and Sunday, Route 15, Bay E).
- **A16 Low (frozen `bd22285bd`)**: West return against R93 at 28.3 and 28.7 °C,
  Ready to R16 23.93 and 23.05 s, 102,520,165 B and 83 programs each;
  Downtown opening 29.0 and 29.2 °C, last mount 36.918 and 37.326 s (+0.408 s);
  live clock shows Live on a GPS bus with no timetable position; bay snapshots
  at 17:15, 17:30 and 17:44 had no overlapping bodies.
- **Follow row failed, fixed, re-run**: on `bd22285bd` a followed Route 39 bus
  (pattern 1010, Friday 8 January, 17:00) stood still for about 3 minutes
  because the road match rejected every segment after the Piedmont corner and
  the selected bus kept its last pose. The same hold is in R92. #1632 ends
  Follow within about 2 s instead. On the release build (`11aa7ec92`, A16 Low):
  the bus disappeared 1.315 s after the gap, the end message and "Bus no longer
  shown" at +1.459 s, Follow hidden, free camera moved 30.07 m; Route 15
  followed through a stop with a largest bus step of 0.271 m; the Lindbergh
  smoke showed four buses with no overlap.

## Known limits (release notes)

1. The bay rule is "no overlaps in the Lindbergh bays", not "no overlaps".
   Elsewhere on the strip roads the same timetable still produces 405, 216 and
   586 intersecting pair-seconds on Friday to Sunday (47, 27 and 40 distinct
   pairs, mostly on Lenox Road and Morosgo Drive); they are identical in R92.
2. A selected bus that is not being followed still waits in place for up to
   three minutes when no bus road is indexed, and an unselected bus can vanish
   and return mid-street. A three-day census (#1630, #1634) puts 156,892 bus
   seconds lost to road-match gaps, 73.7 percent on Sidney Marcus Boulevard and
   East Paces Ferry Road; four eastbound Sidney Marcus links are missing from the
   bus index.
3. A selected live bus card can read Live for about 37 ms after its body
   expires (#1633); present in R93 too.

## Still open

One 14.47 m bus step appeared 0.74 s after unpausing the clock in the Route 39
run, away from the gap; the cause has not been confirmed. #1604 (drag-time
loading slices) and the loading slices in #1596 are held.
