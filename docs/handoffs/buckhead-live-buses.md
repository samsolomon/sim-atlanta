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
bridges. The first mounted Low replay kept one bus and card from z = −6468 to −6532
while R16 yielded to its far form. The seam frame used 83 programs, 54 draws
and 1,061,486 triangles. The one-hour sample, remaining stills and follow clip,
and West capacity check are in progress.
