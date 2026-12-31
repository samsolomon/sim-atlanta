# Buckhead live buses

Refs #1152 and #1309. Draft PR #1566 targets main at `179fbfe7d` after the
manual-pan squash. The restack preserved the live bus diff. Timetable buses
for the whole map are part two of #1152.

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
After the restack, the settled West view at (1000, −6900) received a replay
of the fleet and drew one bus on each tier. Low peaked at 372,503 triangles,
47 draws and 82 programs. High peaked at 1,110,574 triangles, 74 draws and
97 programs.

## One-hour snap sample

The public cached bus endpoint returned 121 responses at 30-second intervals
from about 5:51 to 6:51 p.m. Eastern on 31 December 2026. The responses contained
67 distinct snapshots. I replayed fixes fresh at each snapshot's fetch time
against the fully loaded staged street footprint with the 25 m limit and
normal hold and expiry rules.

Of 19 distinct buses reporting in the Buckhead strip, 16 were hidden at
least once. A snapshot hid a median of three and at most five in the strip.
Three never matched an eligible road while inside the strip. Across the
whole City footprint, 24 distinct buses were hidden at least once while
reporting inside it. The raw service feed covers a larger territory and
contributed 16,298 outside-footprint bus observations across the 121 polls.

