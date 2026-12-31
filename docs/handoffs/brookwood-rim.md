# Brookwood south edge of R16 · 31 December 2026

Refs #1521. Squares owner. The 40 m far grid was 3.8125 m below the supported edge at x 725. Only the coloured far R16 packet gains the 33 Brookwood heights from x 640 through 800. Land, the south wall and height queries follow the same 5 m segments. No rail, white placeholder or detailed terrain change. Older packets keep the old edge. Include in bake 3, run `pnpm data:bake` and rebuild the visitor and strip apps. This changes the visitor far row even with the strip off.

The four land cells add 28 triangles. The straight bottom of the skirt now uses 14 segments, leaving 98 along its top. Together those cost 112 triangles in place of 140. Before and after counts for the two R16 meshes are identical. With the north rim installed Low uses 14,135 triangles and 42,405 indices, High 14,215 and 42,645. Before installation Low uses 13,785 and 41,355, High 13,865 and 41,595. The Low figures include thin west paint. The vertex and index arrays together shrink by 2,590 bytes. The compressed far packet grows by 112 bytes. No extra draw or program.

Compare 720,−5688,−130,66,150 and 720,−5700,83,78,150. In both daylight views the broad brown wedge disappears. A dark diagonal crease is visible on the sloped far terrain. The textured far surface still differs in resolution from the detailed ground. Test the cold white placeholder separately. The strip handoff shows R16 held far during strip publication and the same view after detail mounts.

The Low east projection stays at 1,499,496 with 504 spare, including the distant tree cut and the I-85 join. Verify the final combined pack before opening.
