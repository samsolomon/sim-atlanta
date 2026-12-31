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

### Coverage by area

Buckhead showed **425 of 765 fresh bus observations (55.6%)**, or **3.51 buses
per poll** on average. The mounted Midtown comparison uses the same polls
and the City footprint between z = −6500 and z = −1700. It showed
**575 of 631 (91.1%)**, or **4.75 per poll**. City as a whole averaged
**17.31 shown per poll**. These figures include positions held under the
normal expiry rule and count repeated observations as they appeared to a
polling viewer.

The 373 successful Buckhead snaps moved a fix **5.53 m at the median** and
**12.47 m at the 95th percentile**, with a **maximum of 18.84 m**. Measured
to the chosen road centreline before the lane offset, the counts for
0–<5, 5–<10, 10–<15, 15–<20 and 20–25 m were 167, 109, 87, 10 and 0.
City-wide the corresponding counts were 1,014, 640, 204, 63 and 41
across 1,962 snaps, with a median of 4.81 m and 95th percentile of 15.41 m.

### Buckhead vehicles hidden at least once

Shown share uses fresh polls with that vehicle reporting inside Buckhead.
Distances span the hidden polls and use the nearest centreline in the
existing strip road archive. That archive covers fewer streets than the
painted map, so these are distances to the archived roads. Where the local
Lenox OSM extract supplies a closer road, representative distances to it
are listed separately. Station causes are inferred from the staged GTFS
station and bay coordinates. GPS error is unconfirmed.

| Bus | Shown | Nearest archived road on hidden polls | Evidence for the miss |
| --- | ---: | --- | --- |
| 2306 | 11/13 (84.6%) | Piedmont Road NE, 194 m | Lindbergh Center station access |
| 2309 | 11/33 (33.3%) | Piedmont Road NE, 210–238 m | Lindbergh Center bay area |
| 2365 | 32/59 (54.2%) | Piedmont Road NE, 187–200 m | Lindbergh Center bay area |
| 2388 | 21/24 (87.5%) | Lenox Road, 30–34 m | Missing East Paces Ferry Road NE segment. A representative fix is 9 m from its OSM centreline |
| 2417 | 0/7 (0%) | Piedmont Road NE, 222 m | Lindbergh Center bay area |
| 3618 | 28/29 (96.6%) | Piedmont Road NE, 180 m | Lindbergh Center station access |
| 3635 | 0/64 (0%) | Lenox Road, 96–147 m | Off the archived Lenox network. Representative fixes are 50–163 m from the nearest mapped service road in the local extract. Exact cause unresolved |
| 3646 | 0/8 (0%) | Lenox Road, 71–169 m, and Roxboro Road, 274 m | Near Lenox Station for six polls, with a representative fix 41 m from a mapped service road. Two farther Roxboro-area misses remain unresolved |
| 3647 | 10/14 (71.4%) | Piedmont Road NE, 168–220 m | Lindbergh Center bay area |
| 3682 | 36/60 (60.0%) | Piedmont Road NE, 201–207 m | Lindbergh Center bay area |
| 3690 | 47/53 (88.7%) | Lenox Road, 38–47 m, and Peachtree Road NE, 21 m | Four Lenox misses near the missing East Paces Ferry segment, with a representative fix 2 m from its OSM centreline. Two Peachtree misses were within 25 m of the archived centreline, and the replay did not establish why they failed the match |
| 3706 | 19/45 (42.2%) | Piedmont Road NE, 45–239 m | Reports cluster around the Lindbergh Center access and bays |
| 3739 | 18/49 (36.7%) | Piedmont Road NE, 177–251 m | Lindbergh Center bay area |
| 4612 | 20/74 (27.0%) | Piedmont Road NE, 189–248 m | Lindbergh Center bay area |
| 4636 | 59/69 (85.5%) | Lenox Road, 55–175 m | Missing East Paces Ferry Road NE or its station access. A representative fix is 5 m from East Paces Ferry and 6 m from a service road |
| 4716 | 16/67 (23.9%) | Piedmont Road NE, 200–247 m | Lindbergh Center bay area |

**Course addition to verify:** East Paces Ferry Road NE by Lenox Station.
The local OSM extract contains the street and the traffic rejection list
shows that its local segments were left out of the archive used for bus
courses. This docs-only pass records it as the first candidate. A runtime
course addition needs the matched street geometry and drawn-surface check.
The 25 m guard stays unchanged.

### Course repairs and replay

East Paces Ferry Road NE by Lenox Station has asphalt in the existing strip
ground paint. Its Overture source way is at grade and enters the paving
pass without a bridge, tunnel or access restriction. The archived far
ground colours also show asphalt along the approach near the missed fixes.
The bus course now uses that same source centreline.

Bus 3690's two Peachtree misses were cached repeats of a single observation
with bearing 236°. The archived centreline 20.84 m away carries traffic
northeast, so the one-way heading check correctly rejected it. The prepared
ground paint includes the separate southwestbound centreline, which the
traffic archive omitted between its two adjoining segments. The bus course
now includes that at-grade segment with its original one-way direction.
The 25 m guard stays in place.

On the same 121 polls, Buckhead rose from 425 to **446 of 765 fresh bus
observations shown (58.3%)**, or **3.69 buses shown per poll**. The maximum
hidden per poll fell from five to four. Bus 2388 rose to 24/24 shown,
3690 to 53/53, and 4636 to 65/69. Midtown stayed at 575/631 (91.1%).
The 390 successful Buckhead snaps had a 5.47 m median, 12.47 m 95th
percentile and 20.36 m maximum.

The Lindbergh loop and bays, including standing buses, remain in part two.
Bus 3635 and the two Roxboro misses for 3646 remain open.
