# Broadleaf trunks run into the crown

From the archived Ansley study (`e73af591`), applied to main `2b69c8e8e` as a one-line-per-trunk change in `vignette/world.ts`. The generic World crown sits on rotated octahedra around `trunkH + 0.85R`, so its lowest clumps started 0.3–1.8 m above a trunk that ended at `trunkH` (the study measured 6,595 full-leaf trees on four rows: median gap 0.6–0.8 m, p90 1.1–1.8 m, maximum 3.3 m). Broadleaf and magnolia trunks now run `0.65R` further up into the centre clump, so every trunk overlaps its crown by at least 0.79 m. Pines are unchanged (their crown starts at `trunkH`). No triangles are added.

## Matched stills (before main | after), High, same camera and clock

Dev build, 1440 × 720, clock pinned, vehicles hidden.

- **Ansley** (`cam=1482,-5157,-107,77,58`): [June](high-ansley-june.jpg) · [November](high-ansley-nov.jpg) · [Low, June](low-ansley-low-june.jpg). June leaf-on shows the stump the study found.
- **Piedmont Park** (`cam=1560,-3620,30,66,70`): [June](high-park-june.jpg) · [November](high-park-nov.jpg)
- **Downtown, Centennial Olympic Park** (`cam=286,-335,143,66,90`): [June](high-downtown-june.jpg) · [November](high-downtown-nov.jpg)

## Draw, program and geometry check (production build, same setup, 2026-06-20 14:00)

| View | Calls | Triangles | Programs | Geometry MB | Heap after GC MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| High, full board | 425 → 425 | 5,719,288 → 5,719,288 | 93 → 93 | 207.5 → 207.5 | 343 → 343 |
| High, Ansley opener | 168 → 168 | 4,785,330 → 4,785,330 | 95 → 95 | 233 → 233 | 369 → 369 |
| Low, full board | 344 → 344 | 1,672,843 → 1,672,843 | 79 → 79 | 114.8 → 114.8 | 277 → 278 |
| Low, Ansley opener | 117 → 117 | 1,454,726 → 1,454,726 | 79 → 79 | 125.5 → 125.5 | 276 → 277 |

Only the instance matrix of each trunk changes (a taller cylinder), so counts are identical. January (bare crowns, [matched still](high-ansley-jan.jpg)): the trunk is a little taller and the branching reads as before.

Known, not fixed here: the Models lab's single generic tree (`trees/generic.ts`) builds its trunk before pinning the tree to a broadleaf, so it keeps the pine-height trunk and its crown still floats; City trees are unaffected.
