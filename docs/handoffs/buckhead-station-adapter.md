# Buckhead and Lenox station adapter

29 December 2026 · Refs #1309

The rail integration owner can call `drawBranchStation`, `branchYields`,
`branchGhost` and `branchBerths` from `tiles/buckhead-station-adapter.ts`.
All three geometry consumers share the signed `railSection` in integration
base `b50f8ada1`. Pass the local alignment reference height to `branchGhost`.
Append `branchBerths` to the Lindbergh berths after projecting each pattern
onto its own running track. The adapter keeps the input path and timetable
metres intact.

The berth windows end 3 m inside the 160 m Buckhead and 174 m Lenox
platforms. The regression tests put a 141.9 m consist on each direction of
each physical track, using a synthetic timetable offset and the existing
berth shift. Both ends finish over 2.9 m inside each platform. The tests
also compile the two station forms on both tiers, sample cut floors every
metre in the Buckhead trench and every 0.5 m at both Lenox portals, and check that the 174 m Lenox outline uses the signed track spacing
and mean railhead height at the platform normal. The cut floors sample
at least 0.120 m below the lower rail bed at Buckhead and 0.188 m below it
at Lenox.

| Station | Near triangles, Low / High | Far triangles, Low / High |
| --- | --- | --- |
| Buckhead | 1,538 / 3,132 | 154 / 154 |
| Lenox | 774 / 1,654 | 76 / 80 |

## 29 December plan reviews

The architecture review identified two coordinate boundaries to test.
The stop distance is in GTFS metres, so the adapter projects the two
physical berth ends through the existing path map. The Lenox outline
stores depth, so its caller supplies the height used by the alignment.

The product design review identified the Follow transition over Lenox.
The car module returns separate solid and outline intervals, with an
empty result after the last visible part clears the board. Keep the
existing inferred rail elevations and furnish the camera with the same
railhead used by the vehicles.

The pre-bake timetable checks pass at every distinct stop distance in
both directions, including Red short-turn patterns. The six Buckhead
and four Lenox call positions left at least 3.0 m at the nearest end.
The final rerun on pinned bake 2 used timetable SHA-256 `007d62061e45`,
strip `9972984e2453` and look `a99724ae91dd`. All ten call positions
passed the same 2.9 m minimum end-clearance check in both directions.
The signed track and station sources match the pin's main commit
`859dba34a`. The berth tests exercise the track and timetable
independently of terrain admission.

The proof sheets show High day and night, then Low day and night.
The isolated renderer uses the existing station study scenery and lamps,
with the signed grade, adapter and a CQ400 posed from the graded-car module.
It ran in a private Chrome under the Studio lock in under 45 seconds.
Mounted City ground, lighting and residency checks belong to the combined
rail sweep.

[Buckhead proof](../log/buckhead-rail-adapter/buckhead-signed-proof.jpg) · [Lenox proof](../log/buckhead-rail-adapter/lenox-signed-proof.jpg)
