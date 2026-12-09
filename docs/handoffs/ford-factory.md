# Ford Factory Lofts and 725 Ponce

Ford Factory worker owns the two S6 landmarks on branch `ford-factory`. Measured geometry head `79bf3e767`. Next action is the coordinator’s combined performance run and merge decision.

Both landmarks draw into the existing High building batch when S6 mounts. Low uses its original generic façades. The two terrace cuts are High-only. [Photographs, packed footprints and estimates](../landmarks/ford-factory.md)

The Claude review caught the Low façade regression, the missing arcade returns and an unseated corner lamp. Grok identified the terrain intersecting the terrace, its disconnected corner treads and the exposed earth skirt. The revised deck has joined treads, capped ends and concrete retaining faces that follow the sampled hillside. Both reviews ran twice.

For release, use the existing S6 pack, run `pnpm data:bake` to refresh the source-keyed downtown transport bake, rebuild `web/dist` and redeploy. Full `pnpm data` is unnecessary. The worker copied the release data locally, restaged east packs with `node scripts/stage-square-board.mjs` and rebaked before the final build.

| Camera `2524,-2102,105,64,150`, 384 × 692, 13 areas | Base `62c9e660f` | Geometry head |
|---|---:|---:|
| Low daylight geometry | 165.4 MB | 165.4 MB |
| Low draws / programs | 37 / 83 | 37 / 83 |
| High night geometry | 243.3 MB | 243.8 MB |
| High night draws / programs | 59 / 95 | 59 / 95 |
| High night triangles | 1,461,031 | 1,467,973 |

The measurement script switched the S6 registration between base and head against the same staged data. The 150 m budget camera faces the factory from across the market roof. It measures the mounted close scene. The review cameras give a clearer view of the architecture. [Crossing with PCM](../log/ford-factory/ponce-crossing.jpg) · [Ford canopy lettering](../log/ford-factory/factory-trail.jpg) · [725 Ponce terrace](../log/ford-factory/office-terrace.jpg)
