# Krog district PR 2 · Stove Works, Gravel and Butler

The Krog district worker owns branch `krog-district-stove-works`. Model revision `ae5bb125d` builds on main `ccd98a941`. The coordinator owns the merge and the PR 3 decision.

The warehouse passage, Lake Avenue gateway and Butler's garage share the east-s9 building and ground batches. The market now uses the library's brown brick, exposed bay piers and more lower-pane light at 10 pm. Approved sign lettering and intensity are preserved. [Photographs and estimates](../landmarks/krog-district-stove-works.md) · [Matched day and night views and cameras](../log/krog-district-stove-works/README.md)

## Production measurements

Main and branch used matched staged packs, clocks, viewports and fresh Chromium processes. Default and board use 1440 × 900 at DPR 2, district close and east walks use 384 × 692 at DPR 1, and the named High stills use 1300 × 683 at DPR 1. Sam's reconstructed camera uses a 596 m orbit. The normal close cameras use 150 m or 190 m.

| View | Draws, base → head | Triangles, base → head | Programs | Geometry MB | Post-GC heap MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| High default, day | 197 → 197 | 3,829,689 → 3,829,873 | 95 → 95 | 210 → 210 | 343 → 344 |
| High default, night | 222 → 222 | 3,834,344 → 3,834,344 | 95 → 95 | 209.3 → 209.3 | 342 → 343 |
| High board, day | 436 → 436 | 6,685,261 → 6,685,261 | 93 → 93 | 209.7 → 209.7 | 343 → 343 |
| High board, night | 482 → 482 | 7,075,421 → 7,075,421 | 93 → 93 | 209 → 209 | 342 → 342 |
| Low district, 190 m | 90 → 90 | 1,810,831 → 1,810,683 | 80 → 80 | 155 → 155 | 302 → 302 |
| High district, night at 190 m | 124 → 124 | 4,344,434 → 4,348,012 | 95 → 95 | 235.8 → 236.1 | 375 → 376 |
| High market, 10 pm at 150 m | 145 → 145 | 4,023,159 → 4,026,737 | 94 → 94 | 234.7 → 234.9 | 373 → 373 |
| High Gravel gateway, 150 m | 33 → 33 | 576,729 → 580,307 | 94 → 94 | 235.1 → 235.4 | 374 → 375 |
| High Butler frontage, 150 m | 32 → 32 | 589,478 → 593,056 | 94 → 94 | 236.7 → 236.9 | 376 → 376 |
| High Stove Works court, 150 m | 78 → 78 | 2,979,184 → 2,982,762 | 94 → 94 | 236.7 → 236.9 | 376 → 375 |

Three Low east walks peaked at 348, 348, 347 MB on main and 348, 348, 348 MB on the branch. The median peak change was +0 MB.

Three post-GC Low district readings were 302, 302, 302 MB on main and 302, 302, 302 MB on this branch. The medians were 302 and 302 MB. Geometry stayed at 155 MB. The Low close view drew -148 triangles because the finished roofs replace generic equipment.

The 190 m High night district view added 3,578 triangles. Its 124 draws and 95 programs matched main. Directly counting the authored High finishes gives 990 triangles for Stove Works, 1,240 for Gravel and 1,386 for Butler. The market went from 4,162 to 4,474, adding 312 for its projecting bay piers. These direct counts include the geometry that replaces generic walls and rooftop units. All three neighbours emit zero additional upright Low geometry. The existing market Low finish retains its 90 triangles.

Both High board triangle counts and their peaks matched day and night. The default High daytime sample varied by +184 triangles, with the same peak of 3,833,657. S9 is outside the resident set in all four views. The base already includes the program-fold change from PR 913.

The full local suite passed 20 Rust, 41 Python, 2,331 web and 10 Worker tests. Vitest skipped two web tests. The production build generated 253 static share entries. Before testing, both controls restaged the East and Midtown row packs and ran `pnpm data:bake`.

Deploy by running `pnpm data:bake`, rebuilding `web/dist` and redeploying the Worker assets. The existing source data suffice. The next action is coordinator review of the PR and a separate go for Junction, Studioplex and SPX Alley.
