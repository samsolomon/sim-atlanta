# R16 return slices

The 8 ms resting cap applies only to R16. Drag and Follow keep their shared 2 ms motion budget, and a smaller share still wins. The driver checks elapsed time at generator checkpoints, so a single step or garbage collection can exceed the cap.

This folds in draft #1267’s breaks between the ramp, trail and patch build, with cancellation cleanup. It also splits work inside terrain, grade and cut edges, transport, buildings, garden, parking and rail construction. The finest terrain, grade and transport cadence stays specific to R16. The North Line extension prepares each track, paths and rail tops privately and publishes them together. Generator close or errors release private meshes and roll back the seam. The study only fingerprints geometry with tileAudit=1. The parked R16 bake and Worker remain off.

R16 waits for the Station patch and City callback before capturing the line. A Station or line identity change fails the mount before connect. A Station with no line throughout still gets its neighbourhood and one warning per City. A synchronous beginRow error now releases the loading slot through normal promise cleanup. The old 240 s opening timeout remains unexplained. All 100 Low 6× reruns reached twelve areas (40 main, 40 scoped and 20 on the original timeout revision). Shared external reads still lack a section-wide deadline.

## A16 evidence

The decision rests on **no worse than main on gaps** in these samples. The 250 ms gate did not pass across all rows. Each motion arm had eight loads. Values below give median worst gap in ms and loads over 250 ms.

| Run | Main | Sliced |
|---|---|---|
| Kit7 join, traced | 218.6, 2/8 | 3 ms cap 114.35, 1/8 |
| Kit7 south, traced | 178.9, 3/8 | 3 ms cap 153.75, 0/8 |
| Kit8 join, untraced | 134.3, 1/8 | 6 ms cap 108.6, 0/8 and 8 ms cap 123.95, 0/8 |
| Kit8 south, untraced | 208.45, 3/8 | 6 ms cap 119.25, 1/8 |

Kit8 used main 00fa8566a and candidate 8d16a10df with a separate 8 ms study build. After the pan, median detail return took 7.37 s on main, 9.80 s at 6 ms and 9.11 s at 8 ms (1.74 s slower than main). South Follow reached near detail 44.56 s after starting on main and 51.20 s at 6 ms, a 6.64 s delay. The separate traced 6 ms south repeat recorded a 447.7 ms gap and major GC. Whole-app GC during Follow remains unresolved.

Plain Low opening, six loads per arm, had median ready / all twelve times of 6.574 / 35.381 s on main and 6.527 / 35.465 s at 6 ms. Both timings were within 3%, though all six loads in each arm had an opening gap above 250 ms. **No 8 ms south or opening phone run.** These are study comparisons, not validation of the merged release. Grok’s two rounds ended at 9dd05bde0. The coordinator read the later changes.

## Release

The branch needs data:bake, rebuild and the A16 gate. Run pnpm data:bake before pnpm build because web/src and terrain changes affect the transport and ground fingerprints. Verify the actual release on the phone. No ceiling increase, new material or texture. Draft #1267 need not land separately.
