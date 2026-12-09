# Green roofs · 2026-12-09

The green-roofs worker owns the change and validation. The City coordinator owns integration. The production composites compare `0c43f9ecd` with `c617bd7ed`. A tools-only rebase preserved the compiled web assets. The implementation is now at `e518505f7` on `green-roofs` after main’s program fold and the Kroger model landed. Production comparisons are complete. The [PR #922](https://github.com/samsolomon/sim-atlanta/pull/922) is ready for integration after CI. [Program fold handoff](programs-fold.md) · [Kroger handoff](kroger-725.md)

## Source and count

Stove Works (`osm:way:211061297`, east-s9 beside Krog Street Market) changed from `#8fa66b` to `#b3b0a9` on High and Low. Its archive says retail and carries no roof tag. The V2 seeded palette gave ordinary flat buildings a 6% chance of the lawn swatch. The legacy short-building fallback also offered that swatch, and residential asphalt offered two muted greens. The terrain and lost-deck lawn paths did not supply these colors.

The archived board contexts yielded one explicit `roof:material=grass`, the Ponce City Market shipping room in east-s6. The registered market model already makes that roof a lawn on both tiers. The context now carries that evidence for the generic fallback. An east-s11 archive tag of `roof:colour=green` supplies no evidence of vegetation and does not survive as a drawn building in that row. The market and any other separately drawn landmark roofs remain the responsibility of their models.

Instrumented the actual High and Low builders through all 25 areas, collecting the assigned colors of triangulated roofs. Counts are distinct building IDs within an area. Roofs with separate mapped masses can contribute multiple color changes. Pitched roofs use the rendered plan once across LODs. Authored is the generic builder’s explicit finish hook, which excludes separately drawn landmark meshes. The first two columns give the number of green roofs before the fix. All three default paths are at zero on the branch.

| Board or row | High V2 / legacy / pitched / authored | Low V2 / legacy / pitched / authored | High changed buildings / roofs | Low changed buildings / roofs |
|---|---:|---:|---:|---:|
| auburn | 6 / 0 / 10 / 0 | 6 / 0 / 10 / 0 | 132 / 132 | 132 / 132 |
| brookwood-south | 7 / 4 / 152 / 0 | 7 / 4 / 152 / 0 | 302 / 431 | 302 / 431 |
| brookwood-station | 7 / 3 / 151 / 0 | 7 / 3 / 151 / 0 | 270 / 271 | 270 / 271 |
| downtown | 21 / 27 / 5 / 0 | 21 / 27 / 5 / 0 | 559 / 615 | 559 / 615 |
| east-s1 | 13 / 9 / 45 / 0 | 13 / 9 / 45 / 0 | 277 / 277 | 277 / 277 |
| east-s2 | 3 / 0 / 169 / 0 | 3 / 0 / 169 / 0 | 236 / 236 | 236 / 236 |
| east-s3 | 3 / 2 / 170 / 0 | 3 / 2 / 170 / 0 | 263 / 263 | 263 / 263 |
| east-s4 | 1 / 3 / 230 / 0 | 1 / 3 / 230 / 0 | 308 / 308 | 308 / 308 |
| east-s5 | 10 / 3 / 196 / 0 | 10 / 3 / 196 / 0 | 414 / 414 | 414 / 414 |
| east-s6 | 10 / 7 / 92 / 0 | 10 / 7 / 92 / 0 | 332 / 332 | 335 / 335 |
| east-s7 | 10 / 4 / 65 / 0 | 10 / 4 / 65 / 0 | 190 / 190 | 190 / 190 |
| east-s8 | 11 / 3 / 142 / 0 | 11 / 3 / 142 / 0 | 332 / 333 | 332 / 333 |
| east-s9 | 10 / 5 / 142 / 0 | 10 / 5 / 142 / 0 | 387 / 387 | 387 / 387 |
| east-s10 | 11 / 14 / 206 / 0 | 11 / 14 / 206 / 0 | 438 / 438 | 438 / 438 |
| east-s11 | 6 / 6 / 48 / 0 | 6 / 6 / 48 / 0 | 175 / 175 | 175 / 175 |
| king | 1 / 0 / 0 / 0 | 1 / 0 / 0 / 0 | 26 / 26 | 26 / 26 |
| midtown-central | 18 / 7 / 138 / 0 | 18 / 7 / 138 / 0 | 530 / 574 | 530 / 574 |
| midtown-south | 25 / 12 / 55 / 0 | 25 / 11 / 55 / 0 | 459 / 517 | 459 / 517 |
| midtown-upper | 9 / 6 / 143 / 0 | 9 / 6 / 143 / 0 | 400 / 544 | 400 / 544 |
| north-band | 17 / 2 / 15 / 0 | 17 / 2 / 15 / 0 | 236 / 302 | 236 / 302 |
| north-corner | 6 / 1 / 3 / 0 | 6 / 1 / 3 / 0 | 94 / 94 | 94 / 94 |
| r16 | 6 / 4 / 128 / 0 | 6 / 4 / 128 / 0 | 268 / 269 | 268 / 269 |
| south-band | 8 / 1 / 46 / 0 | 8 / 1 / 46 / 0 | 167 / 174 | 167 / 174 |
| south-corner | 1 / 0 / 0 / 0 | 1 / 0 / 0 / 0 | 7 / 7 | 7 / 7 |
| summerhill-north | 10 / 3 / 72 / 0 | 10 / 3 / 72 / 0 | 158 / 158 | 158 / 158 |

On High, 356 buildings had the default lawn color and 2,423 had one of the two default green asphalt swatches. On Low those counts were 355 and 2,423. The new palette changed 7,467 roof surfaces across 6,960 building entries on High and 7,470 across 6,963 on Low. The registered Kroger model took ownership of one east-s6 roof on High after the first audit.

## Camera

The Krog camera comes from fitting the roof outline in Sam’s reference to the mapped Stove Works footprint. The fitted median outline error was about one pixel on a 950 px copy. The screenshot stays outside the repository. [Krog daylight](http://localhost:5317/?view=city&east=1&q=high&cam=2483,-317,-141.6,69.1,615&t=2026-11-21T10:00:00-05:00) · [Krog night](http://localhost:5317/?view=city&east=1&q=high&cam=2483,-317,-141.6,69.1,615&t=2026-11-20T22:00:00-05:00)

## Matched renders

[Krog district](../log/green-roofs/krog.jpg) · [Centennial opener](../log/green-roofs/opener.jpg) · [Ansley](../log/green-roofs/ansley.jpg) · [Full board](../log/green-roofs/board.jpg)

| View | Programs | Calls | Triangles | Geometry MB | Heap after GC MB | Peak heap MB |
|---|---:|---:|---:|---:|---:|---:|
| High Krog day | 98 → 98 | 98 → 98 | 2,154,464 → 2,154,464 | 233.8 → 233.8 | 373 → 373 | — |
| High Krog night | 98 → 98 | 113 → 113 | 2,165,469 → 2,165,469 | 232.5 → 232.5 | 372 → 372 | — |
| High Centennial day | 99 → 99 | 193 → 193 | 3,787,870 → 3,787,870 | 208.9 → 208.9 | 342 → 343 | — |
| High Centennial night | 99 → 99 | 222 → 222 | 3,797,647 → 3,797,647 | 208.9 → 208.9 | 342 → 342 | — |
| High Ansley day | 97 → 97 | 179 → 179 | 5,538,641 → 5,538,641 | 234.1 → 234.1 | 367 → 367 | — |
| High Ansley night | 96 → 96 | 200 → 200 | 5,570,288 → 5,570,288 | 234.1 → 234.1 | 368 → 368 | — |
| High Full board day | 94 → 94 | 431 → 431 | 6,612,958 → 6,612,958 | 208.7 → 208.7 | 342 → 342 | — |
| High Full board night | 94 → 94 | 482 → 482 | 7,015,014 → 7,015,014 | 208.7 → 208.7 | 341 → 342 | — |

| View | Programs | Calls | Triangles | Geometry MB | Heap after GC MB | Peak heap MB |
|---|---:|---:|---:|---:|---:|---:|
| Low Krog day | 82 → 82 | 59 → 59 | 517,999 → 517,999 | 152.8 → 152.8 | 300 → 300 | 301 → 301 |
| Low Centennial day | 81 → 81 | 165 → 165 | 1,766,200 → 1,766,200 | 143.6 → 143.6 | 276 → 276 | 276 → 276 |
| Low Full board day | 80 → 80 | 338 → 338 | 1,710,430 → 1,710,430 | 115.7 → 115.7 | 277 → 277 | 278 → 278 |

Render counts are from production previews at 1440 × 900 CSS pixels at DPR 2 on High and 384 × 692 at DPR 1 on Low. Calls are the final sampled frame and triangles are the sample median. Last-frame High board triangles also matched at 6,609,378 by day and 7,011,854 at night. Low heap after GC, peak heap and geometry each had a measured delta of zero. Centennial retained 99 programs by day and at night. On High, the single post-GC samples moved by 1 MB on Centennial day and full board night. All sampled views matched in programs, draws, median triangles and geometry.

### Matched-frame pixel diffs

The High Centennial and full-board frames use the identical camera and frozen clock with `&perf&nopass=grade,gtao&speed=0`. Omit the bottom toolbar and help prompt rectangle, where the animated radio art also changes between loads. The strongest differences in the scene follow roof outlines. The much smaller night differences follow the same surfaces.

| View | Pixels with at least one RGB channel differing by more than 12/255 |
|---|---:|
| Centennial day | 194,637 / 4,900,860 |
| Centennial night | 37,540 / 4,900,860 |
| Full board day | 91,222 / 4,900,860 |
| Full board night | 26,473 / 4,900,860 |

[Thresholded pixel diffs](../log/green-roofs/pixel-diff.png)

### Current main after the program fold and Kroger

Base `591b012e3`, measured head `e518505f7`. The production preview settings match the first comparison.

| View | Programs | Calls | Triangles | Geometry MB | Heap after GC MB | Peak heap MB |
|---|---:|---:|---:|---:|---:|---:|
| High Centennial day | 95 → 95 | 193 → 193 | 3,787,870 → 3,787,870 | 208.9 → 208.9 | 342 → 342 | — |
| High Centennial night | 95 → 95 | 222 → 222 | 3,797,647 → 3,797,647 | 208.9 → 208.9 | 342 → 342 | — |
| High Full board day | 93 → 93 | 431 → 431 | 6,612,958 → 6,612,958 | 208.7 → 208.7 | 342 → 342 | — |
| High Full board night | 93 → 93 | 482 → 482 | 7,015,014 → 7,015,014 | 208.7 → 208.7 | 342 → 342 | — |

| View | Programs | Calls | Triangles | Geometry MB | Heap after GC MB | Peak heap MB |
|---|---:|---:|---:|---:|---:|---:|
| Low Krog day | 80 → 80 | 59 → 59 | 517,999 → 517,999 | 152.8 → 152.8 | 301 → 300 | 302 → 300 |
| Low Centennial day | 80 → 80 | 164 → 165 | 1,766,200 → 1,766,200 | 143.6 → 143.6 | 276 → 276 | 277 → 276 |
| Low Full board day | 79 → 79 | 338 → 338 | 1,710,430 → 1,710,430 | 115.7 → 115.7 | 277 → 278 | 278 → 278 |

The program fold brought Centennial down to 95 before the roof change. The updated palette kept it at 95 by day and at night and kept the board at 93. All four High draw and triangle pairs match. Low geometry has a delta of 0.0 MB and the sampled Low heap peaks stayed flat or fell. In the single post-GC samples, Krog fell by 1 MB and the board rose by 1 MB. The Low Centennial final frame had one more visible mesh and draw on the head. Geometry, material and mesh inventories and median triangle counts matched, while the two runs sampled different numbers of moving vehicles.

The current-main daylight pixel diffs reproduce the earlier roof masks exactly at the same cutoff. Centennial has 194,637 changed scene pixels and the full board has 91,222, each out of 4,900,860 after the toolbar mask.

[Current-main daylight pixel diffs](../log/green-roofs/current-pixel-diff.png)

## Checks and deployment

Both revisions passed `pnpm data:bake`. Across all eleven colored east far packets, the only changed bytes after decompression were the roof RGB channels. All three white placeholder packets and both Brookwood South ground packets were byte-identical. The downtown transport packets kept the same geometry payload and changed only the code fingerprint and derived input fingerprint.

The rebased head passed full `pnpm test` and `pnpm build`, including 20 Rust tests, the Python pipeline suite, 2,318 web tests in 442 files and 10 Worker tests. The staged-data suite ran. The standalone share build emitted 253 entries. The archived-board audit returned identical counts after the east-row-loading rebase. The subsequent tools-only rebase reproduced the SHA-256 manifest of every compiled web asset.

On a checkout with staged release data, run `node scripts/stage-square-board.mjs` to refresh the OSM board context, then `pnpm data:bake` to refresh the colored east far forms and matching downtown fingerprints. Run `pnpm run deploy` for the approved release, which runs `pnpm build` to produce `web/dist` and publishes the Worker assets. A standard fresh release `pnpm data` already includes the context staging and bake. The roof change needs no new source download or raw DEM rebuild.

Claude reviewed `5d6ff1118` and found no blocking code issue. The archived context regeneration check passed all 23 boards, resolving the question of other staged boards missing a grass tag. Chrome rendered the completed views. The coordinator’s Orca review tab shows the Krog composite because the embedded interactive view was still building at capture. The byte comparison distinguishes the colored far packet, which needs refreshing, from the white placeholder, which carries shape only. The local regression test allows the renderer’s existing RGB quantization.
