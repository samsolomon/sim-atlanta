# Plan: lamp light on the GA 400 corridor road, High only (Refs #1309)

**Why.** Releases draw GA 400 from the corridor road packet (`strip_road.py`), which carries no light. The
lit near-square road of #1442 is taken out by the overlay, so its light never shows.

**What reaches it.** On the R88 pack (road pin `c6285d53`), 129 street lamps are within 11.5 m and 4 m of
height of the corridor road, once the 24 bank lamps stand on their banks. 2,611 road faces lie under them.

**Options.** No new draw, program or texture in any of them: the road already uses the facade material, which
needs #1442's strip-only light term (`vBase < -30000`).

| High | A. Lit vertices, High packet | B. Flat pool shapes, made in the client | C. Road faces cut to pools |
|---|---|---|---|
| Triangles | +13,703 near (26,664 now), measured | about +3,100 (24 a lamp), estimate | at least +2,611, then splits for falloff |
| Vertices | +9,289 (45,130 now; 16-bit room) | about 2,200 | at least as many as A's order |
| Page and graphics memory | about +0.28 MB | about +0.05 MB | not priced |
| Bytes on the wire | about +0.25 MB raw, High only | 0 | as A |
| Lane lines | kept | hidden under each pool, by day too | kept |

A was measured by running #1442's `lightRoad` (split where straight shading misses the pool by over 0.1)
over the shipped near triangles. Wire size after compression is not measured.

**B is how #1567 lit the stations,** and it fits there because the paving is one colour: the pool replaces the
paving. A road has lane lines and edge strips. An opaque shape in the road's program covers them by day, and it
must be fitted to the deck's grades at load, on the main thread.

**Recommendation: A.** `strip_road.py` writes a second, lit packet named `highRoad` in the strip index; High
loads it in place of `road`, and Low's packet is the same bytes as today. Near triangles only: the far list
keeps today's triangles.

**Cost to Low.** One more reference in the shared index, about 150 bytes. If Low may pay nothing, the
alternative is to split in the client from the lamp list, which adds main-thread work at load and is not priced.

**Before any GO.** Build with the release overlay and release data. Join peaks for both tiers, night stills of
GA 400 near and far before and after, the restore path after a lost context with `highRoad`, and a check that
Low's packet hash does not change.
