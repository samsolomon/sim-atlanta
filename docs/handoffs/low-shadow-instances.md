# Low: only the trees inside the sun's shadow box are cast

Refs #1654. `web/src/city/shadow-instances.ts`, used by `sun-shadow-gate.ts` on Low.

Three casts an instanced batch whole. City's trees and roof parts come as batches a whole row long, so one sun shadow redraw at High West sent about 408,000 triangles of them, most of them outside the 1,040 m shadow box. For the length of the redraw those batches now step aside for stand-ins holding only the instances inside the box. Each stand-in keeps its batch's own matrices to the bit, so the shadow map is the same one.

A batch with its own depth material, callbacks, morphs or a list of materials is left alone. The warm-up's own scene is left alone too. `?perf&nopass=shadow-instances` turns it off for comparisons.

Not done: High, which could save draws the same way, and the white placeholders of rows that are not loaded.
