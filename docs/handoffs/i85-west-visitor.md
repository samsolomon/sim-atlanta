# I-85 west on the visitor build · 30 December 2026

Squares owner · `samsolomon/i85-west-visitor` · Refs #1309

East S1 could mount while R16 showed flat road paint. The visitor now
draws the same west deck as #1474 inside R16's existing far mass mesh.
Its 1,006 vertices and 536 triangles cost 24,342 bytes per copy, or
48,684 bytes across CPU and GPU. No new draw, texture, program or shadow
pass. The square-mosaic chunk grew by 5,402 bytes before compression.
The large S1 viaduct stays lazy. No Buckhead switch is enabled.

Near S1 starts the R16 far preload alongside its own build and waits
before mounting. Far S1 also waits when the view needs both rows and
R16 is unmounted. A permanent error or two transient R16 failures
still let S1 through against white. This avoids blocking navigation
indefinitely, but the cut can return on failed downloads.

Compared production builds against 8c1dd3f3b at 1850,-6380,60,47,300
and 1800.01,-6374.5,67,74,150 at 12:09 and 21:00 EST on 29 December.
All eight controls showed the cut. Both tiers now carry the roadway,
yellow median and white dashes across x 1800 in both views at both times.
The near parapets still stop at the join. Night contrast is low.

All 14 selected visitor performance rows passed without retries, including
all East rows, both R16 mounts, Low R16 north and Brookwood southeast.
Low R16 north measured 636,993 of 660,000 triangles. Brookwood southeast
measured 2,003,406 of 2,010,000. Low East seams reached 199.1 of 210 MiB
geometry. Low April and July walks peaked at 341 and 342 MiB heap.
The R16 mount on Low finished at 346 MiB after GC, 6 MiB above that
route's advisory target. Both shader sweeps had zero late compiles.

Run `pnpm data:bake` then rebuild and deploy. Both fresh bakes had
identical downtown transport geometry but different code fingerprints,
so old transport files would force a rebuild in the browser. Both
strip-off scans found zero leaks in 46 outputs. All 253 generated share
pages changed only in the hashed JavaScript filename. No preview image
or video comparison, physical phone run or live deploy was performed.

On the spring 384 × 692 replay the 300 m camera rose from 348,504 to
349,040 Low and 1,636,147 to 1,636,683 High. Calls and programs held at
29/71 and 51/97. At 150 m the early samples varied. A repeat with
120 frames per arm and draw capture confirmed exactly 536 additional
triangles on each tier, still 29/82 Low and 44/96 High at capture.
The type check and 108 focused tests passed, including visitor preload
sharing, bounded retries and the delayed near mount.
