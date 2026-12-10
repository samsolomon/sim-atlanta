# Extra Space Storage roof at Hulsey

Sweet Auburn owns the joined footprint of `osm:way:270493897`, including its East S9 side. Both original fragments used the same building metadata. The whole footprint keeps that finish, and the footing samples only the original Sweet Auburn fragment. The existing clip opens at x = 1800 when S9 loads. Far forms use the original row-local pieces.

Sam's camera is `?view=city&q=high&speed=0&east=1&cam=1890,273,42,58,495&t=2026-11-20T14:00:00-05:00`. Full night uses 22:00 local. The normal camera loads S9 and leaves S10 unloaded. To hold both rows in a development build, use `&perf=silent&dev&mindist=50&eastfree=1&eastcap=all`, start at `cam=1820,337,-71,65,180`, move through S9 with `__setView(53,60,190,2230,80)`, then return with `__setView(42,58,495,1890,273)`.

Packaging needs `pnpm data:bake` before rebuilding. The building fixture changes the fingerprint for the downtown transport bake, while the ground bake fingerprint stays the same.

The matched stills show the roof and continuous cream façade with the former cut on the left. Both sides still have windows and lit panes. The generic roof fixtures are placed across the whole roof. The before stills use the merged source tree from #939. [S10 unloaded, day and 22:00](../log/extra-space-roof/storage-marked.jpg) · [S10 loaded, day and 22:00](../log/extra-space-roof/storage-resident.jpg)
