# Low road index allocation • 2026-12-29

Squares owner, based on 67c1e0446. The Low working buffer covers the largest
two-by-two sharp block plus all remaining far runs. It keeps room for every
paint face even when the paint trial skips some. High and the immutable source
lists stay unchanged. The admission ticket and allocation share the calculation.

On strip pin 9972984e, the largest of 25 blocks starts at 0/41/29.
It needs 46,749 of 78,162 indices. Two copies at two bytes each save
125,652 B without changing triangles or draws. The proposed 70 m ribbon
adds 37,440 B and 390 triangles separately, for a projected net saving
of 88,212 B. No change to packet reload or vertex release charges.

The focused strip-road and lane-paint tests cover jumps, grouped paint, context
restore and an impossible fifth sharp run that must fail before any write or
restore. After the phone gate, verify the joined build on both return routes,
including context loss. The track owner checks both mouths against 50 m.
