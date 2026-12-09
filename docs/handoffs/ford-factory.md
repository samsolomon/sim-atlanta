# Ford Factory Lofts and 725 Ponce

Ford Factory worker owns the two S6 landmarks on branch `ford-factory`. Measured geometry head `d83c1b9f8`. [PR #909](https://github.com/samsolomon/sim-atlanta/pull/909) awaits the coordinator’s combined performance run and merge decision.

Both landmarks draw into the existing High building batch when S6 mounts. Low uses its original generic façades. The two terrace cuts are High-only. [Photographs, packed footprints and estimates](../landmarks/ford-factory.md)

The Claude review caught the Low façade regression, the missing arcade returns and an unseated corner lamp. Grok identified the terrain intersecting the terrace, its disconnected corner treads and the exposed earth skirt. The revised deck has joined treads, capped ends and concrete retaining faces that follow the sampled hillside. Both reviews ran twice.

For release, use the existing S6 pack, run `pnpm data:bake` to refresh the source-keyed downtown transport bake, rebuild `web/dist` and redeploy. Full `pnpm data` is unnecessary. The worker copied the release data locally, restaged east packs with `node scripts/stage-square-board.mjs` and rebaked before the final build.

| Production view | Programs, base → head | Draws, base → head | Triangles, base → head | Triangle delta |
|---|---:|---:|---:|---:|
| High (Centennial) | 99 → 99 | 193 → 193 | 3,787,644 → 3,787,644 | +0 |
| High night (Centennial) | 99 → 99 | 222 → 222 | 3,797,421 → 3,797,421 | +0 |
| High board | 94 → 94 | 431 → 430 | 6,612,625 → 6,612,625 | +0 |
| High night board | 94 → 94 | 482 → 482 | 7,013,467 → 7,013,467 | +0 |
| High board, east enabled | 94 → 94 | 434 → 435 | 6,738,014 → 6,738,014 | +0 |
| High night board, east enabled | 94 → 94 | 486 → 486 | 7,138,856 → 7,138,856 | +0 |
| S6 Low close | 83 → 83 | 37 → 37 | 467,725 → 467,725 | +0 |
| S6 High night close | 95 → 95 | 59 → 59 | 1,460,605 → 1,467,547 | +6,942 |

Release base `dbb302509` and model `d83c1b9f8` used separate production builds and separate local bakes. A fresh browser sampled each entry with the suite’s pinned start time and viewport. S6 close geometry was 165.4 → 165.4 MB on Low and 243.3 → 243.8 MB on High night. The board cameras mounted 12 areas and did not mount S6. Its two finishes apply in the close camera, which mounted 13 areas. The harness reports draws on the last frame and triangles as the sample median. Day board draws varied by one in opposite directions with east off and on. Neither board mounted S6, and both S6 close views had identical base and head draw counts.

Local `pnpm test` passed, including the Rust, Python, web browser and worker suites. The web suite passed 2,302 tests and skipped its mutually exclusive unstaged-data placeholder. The worker passed all 10 tests. The production build generated 253 share entries.

[PCM crossing](../log/ford-factory/ponce-crossing.jpg) · [Ford canopy sign](../log/ford-factory/factory-trail.jpg) · [Office terrace](../log/ford-factory/office-terrace.jpg)
