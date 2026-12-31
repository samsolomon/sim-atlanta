# Buckhead live buses

Refs #1152 and #1309. This is the live cut, stacked on the manual-pan branch at
`1d385fa82`. Timetable buses for the whole map are part two of #1152.

City uses the existing live feed and its three-minute freshness limit. It accepts
a fix within 25 m of an eligible road, with a 4 m inset at the outer footprint.
Midtown and the Buckhead strip share one bus instance mesh. The cross-seam glide
follows connected centreline pieces, with height sampled from the drawn terrain
or bridge tread. A fix inside the map that cannot be snapped keeps the last
usable pose and its observation time. A bus reporting beyond the footprint
leaves City coverage. The card keeps the downtown Live position and route labels.

The change reuses mounted City streets and the existing strip traffic archive.
Only the archive's at-grade intervals have a strip bus surface provider. A
strip bridge, tunnel or local access lane without a known drawn road and height
is outside the verified snapping coverage. The shared poll, Worker edge cache,
upstream traffic, and pack inputs need no changes. Refresh the existing release
bakes for the new web fingerprint and rebuild the app.

Focused tests exercise four crossings on the stored Peachtree and Piedmont
centre lines, rejection and expiry, a delayed surface, and existing downtown
bridges. The Mac browser suite passed 73 tests with two pack-dependent skips.
The production build passed the strip-off bundle scan with 47 outputs and zero
leaks. The existing Downtown, R16 and East S1 local bake proofs passed.

The [Peachtree stills and follow clip](../log/buckhead-live-buses/README.md)
capture one bus and the same Live card from z = −6468 to −6532 as R16 yielded
to its far form. The four passes sampled 1,863 frames with no missing or
doubled bus and no follow ID change. The seam reached 83 programs on Low and
98 on High. The highest captured frame on Low used 1,064,530 triangles and
56 draws. On High the highest frame used 5,194,858 triangles and 175 draws.
The settled West capacity check and the one-hour public feed sample are pending.
