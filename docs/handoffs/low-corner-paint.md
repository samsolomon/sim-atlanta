# Low corner paint · 30 December 2026

Refs #1309 and #1517. Squares owner, local trial `samsolomon/low-800-trial` at 95507f661. Leave the visitor switch off and #1504 held for a decision. For a candidate, bake the strip world and its sheets, refresh the pack, regenerate the road overlay against that pin, stage the assets, run `pnpm data:bake` and rebuild the candidate app. Old pins without optional sheets keep the existing pair. The trial needs its own 256 px sheets. A mismatched 512 px optional image falls back to the overview.

## What changed

The earlier [512 px comparison](../log/low-corner-paint/phone.jpg) covered 25 junctions. The 400 m rule also selected extra squares over 16 of 21.6 km², about 74% of the strip by area. That is a geometric estimate, not a measure of visits. The resulting loss of detail on both primary squares was clear at Lenox.

The trial keeps the usual 800 px paint on the two closest detailed squares. The existing 512 px fallback remains for memory pressure. Up to two 256 px sheets add roads, roofs and lamp pools to the existing coarse ground when the junction and its 100 m margin intersect the view. Their 36 static PNGs total 2,671,607 bytes. The sheets share the ground shader and add one draw apiece without adding triangles. They cannot restore buildings or sharpen the ground silhouette.

Low decodes the two main bitmaps in sequence and closes each after use. Only the smaller bitmap allocation comes off the staging peak. The extra sheets have their own ticket and deadline after the pair publishes. They release before the next pair or host stages. A failed sheet leaves the atlas visible. A cancelled native decode retains its charge until it drains. The extra sheets use the last published atlas season even while a new season is loading.

## Studio check

Chrome, 384 × 692, cold cache, 30 March 2027, day and night. At 2828 Peachtree (519, −8845, 307°, 48°, 600 m), the side road returned at a softer resolution than in the 512 px version. The main pair stayed sharp. Admission rose from 103 to 105 draws and remained at 781,984 triangles. Both extras cost 1,754,548 resident bytes there, plus 16,712 bytes for the expanded index.

On the pan, x 550 peaked at 101,011,079 bytes against 102,760,448. At x 610 a rank reversal kept the same pair and needed no upload (67,355,340 bytes). The plain build lost detail for 38 frames each day and night. The trial kept the pair visible for all 704 frames. Extra sheets reverted to overview for seven frames at x 550 and six at x 660 in each run. No physical phone was tested.

On changing to winter, the earlier build repainted corners 300 ms before the rest. The trial published both together after 288 ms. A forced HTTP 410 on summer kept both paint layers in winter. Nearby 3D trees still changed to summer until reload.
