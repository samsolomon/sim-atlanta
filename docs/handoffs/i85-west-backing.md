# I-85 west backing · 29 December 2026

Squares owner, branch `samsolomon/i85-west-backing`, base `9d474425a`. Strip only.
The GA 400 owner's inferred west profile carries both treads, the outside
faces and white edge lines. Southbound descends over 30 m and northbound
over 84 m. The three bridge pieces for ways 38982156, 38983378 and
369529892 leave the far map. The approaches keep their ground paint.
No extra file or bake is needed for the constants. Rebuild the candidate.

Near and far S1 start the same R16 preload alongside their own work.
Publication waits for the west backing. R16 retains its own far meshes
while built and switches visibility on handover. A permanent failure or a
second transient failure lets S1 through on white, as agreed. Background
retries remain available for transient failures. No joint near hold.

| Both tiers, pin 9972984e | Before | With deck | Change |
| --- | ---: | ---: | ---: |
| R16 far mass vertices | 20,225 | 20,287 | 62 |
| After rim, triangles | 10,389 | 10,439 | 50 |
| Active attribute and index bytes per copy | 487,059 | 488,661 | 1,602 |
| Painted road records | 743 | 740 | −3 |

Offline check of the matched row with a synthetic rim using its own coarse
heights. The CPU and GPU charge grows by 3,204 B. One existing mass draw,
no shadow pass. The shared reservation includes all 50 triangles on both
tiers. With the separate road index saving and 70 m ribbon the Low estimate
is 1,499,747 east and 82,744 B left west after the 20,000 B reserve.

At 1440 × 900, bearing 0°, tilt 53°, range 540 m, the offline mass sphere
intersects the camera frustum at x 2000, z −5320. On the earlier Low
trace that pose still had a 13,329-triangle white placeholder. Bringing the
far row forward also brings forward the existing land draw and the rim.
Check actual submissions independently of admission.

Focused tests covered strip on and off, geometry, cold publication, a shared
request, retry success and failure, the near mount and the opening ticket.
Single-entry type checks passed. No browser or candidate build during the
phone gate. After release, run the strip-off bundle check and one locked
joined replay on Low and High. Record draws, programs, bytes, row visibility
and index ranges on both legs at x 2000, z −5300 to −6900 every 10 m.
Inspect x 1492–1575 in motion in both directions and x 1900–2200 facing
west by day and night. Inspect the stop of the lane dashes at x 1800 and
the cold start with R16 delayed.
