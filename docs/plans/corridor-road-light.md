# Plan: lamp light on the GA 400 corridor road, High only (Refs #1309)

**Why.** Releases draw GA 400 from the corridor road packet (`strip_road.py`), which carries no light. The
lit near-square road of #1442 is taken out by the overlay, so its light never shows.

**What reaches it.** On the R88 pack (road pin `c6285d53`), 129 street lamps are within 11.5 m and 4 m of
height of the corridor road, once the 24 bank lamps stand on their banks.

**Decision: fixed pools in the headlight batch** (`city/headlight-pools.ts`). High only, no new draw or
program, no road packet change, nothing on Low. The pools are additive and hidden by day, so lane lines show
as now and keep their contrast at night. One 2-triangle quad a lamp: 258 triangles, against 13,703 for lit
vertices in a High-only road packet.

**Does it fit?** Measured on the shipped road, over the 8 m around each lamp (barrier tops left out):

| | Result |
|---|---|
| Room in the batch | 640 instances, a constant; 129 more cost about 9 KB of buffers |
| Deck grades and facets | median 97% of the road under a lamp is within 5 cm of one tilted plane; 8 lamps miss by over 0.3 m |
| A plain square quad | **no:** 91 of 124 lamps would have over a fifth of the disc in the air over a drop, glowing on nothing |
| Quad clipped to one straight strip | yes: median 0% lit off the road and 0% of the road missed; 3 lamps spill and 4 miss by over a fifth |
| Beside moving headlights | same draw and blend; the shader needs a switch per instance (round amber pool, not two beams) |

**What it takes.**
- One more instanced attribute, the clip strip, and a switch for the pool's shape and colour. Same program.
- Capacity raised from 640 to about 770. Lamps are added only near the camera (about 450 m).
- An offline step writes each lamp's quad and strip from the road packet and the lamp list, about 5 KB. High
  alone loads it, by a dynamic import, so Low and the strip-off build fetch nothing. It is tied to the road
  packet's hash, so a new road pack cannot keep old pools.
- The few lamps that fit badly are left out, by a stated threshold.

**Not measured.** How additive pools look beside the painted ground pools: the level ground past the strip
is clipped off, so they should not double, but brightness needs matched stills.

**Before any GO.** Build with the release overlay and release data: night stills of GA 400 near and far,
before and after, a day still showing no change, High's join peak, and Low and strip-off byte checks.
