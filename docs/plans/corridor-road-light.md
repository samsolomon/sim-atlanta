# Plan: lamp light on the GA 400 corridor road, High only (Refs #1309)

**Why.** Releases draw GA 400 from the corridor road packet (`strip_road.py`), which carries no light. The
lit near-square road of #1442 is taken out by the overlay, so its light never shows.

**What reaches it.** On the R88 pack (road pin `c6285d53`), 129 street lamps are within 11.5 m and 4 m of
height of the corridor road, once the 24 bank lamps stand on their banks.

**Recommendation: fixed pools in the headlight batch** (`city/headlight-pools.ts`). High only, no new draw or
program, no road packet change, nothing on Low. The pools are additive and hidden by day, so lane lines show
as now and keep their contrast at night. One 2-triangle quad a lamp: at most 258 triangles, against 13,703 for
lit vertices in a High-only road packet.

**The three risks named,** measured on the shipped road over the 8 m around each lamp (barrier tops left out):

| Risk | Finding |
|---|---|
| Instance cap | 640, a constant. 640 + 129 lamps = 769, about 9 KB more buffers. Only lamps within the pools' 1,400 m range are added. |
| Beside moving headlights | Same draw and blend, so they add up. The shader needs a second pool shape (round and amber, not two beams). How bright the sum looks is not measured. |
| Seams between deck facets | One flat quad a lamp, so no seam inside a pool. Median 97% of the road under a lamp is within 5 cm of one tilted plane; 8 lamps miss by over 0.3 m. |

**One risk not on the list: overhang.** A square quad does not work: at 91 of 124 lamps over a fifth of the
disc would hang in the air over a drop. Laid as one straight strip of road, the median lamp has 0% lit off the
road and 0% of its road missed; 3 lamps spill and 4 miss by over a fifth.

**What it takes.**
- The quad itself is the strip (`add()` already lays a path-aligned rectangle of a given width), with an oval
  falloff and the lamp shape picked by the sign of `aPower`. That needs no new attribute, but the pool centres
  on the strip, up to a few metres off the lamp; this form is not built or measured.
- An offline step writes each strip from the road packet and the lamp list, about 5 KB, tied to the packet's
  hash. High alone loads it, by a dynamic import.
- The few lamps that fit badly are left out, by a stated threshold.

**The strip-off rule.** The headlight program belongs to every High visitor. The raised capacity and the lamp
shape (a material define) would be set only when the strip is on, so a strip-off visitor builds and runs what
they do now. The few added lines of source are still in the City chunk; whether that is acceptable is for the
coordinator.

**Not measured.** How additive pools look beside the painted ground pools: the ground past the strip is not
covered, so they should not double, but brightness needs matched stills.

**Before any GO.** Build with the release overlay and release data: night stills of GA 400 near and far,
before and after, a day still showing no change, High's join peak, and Low and strip-off byte checks.
