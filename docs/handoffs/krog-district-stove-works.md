# Krog district PR 2 · Stove Works, Gravel and Butler

The Krog district worker owns branch `krog-district-stove-works`. Model revision `63f0219d4` builds on main `ee5f142dd`. The coordinator owns the merge and the PR 3 decision.

The warehouse passage, Lake Avenue gateway and Butler's garage share the east-s9 building and ground batches. The market now uses the library's brown brick, exposed bay piers and more lower-pane light at 10 pm. Approved sign lettering and intensity are preserved. [Photographs and estimates](../landmarks/krog-district-stove-works.md) · [Matched day and night views and cameras](../log/krog-district-stove-works/README.md)

## Production measurements

Main and branch used matched staged packs, clocks, viewports and fresh Chromium processes. Default and board use 1440 × 900 at DPR 2, district close and east walks use 384 × 692 at DPR 1, and the named High stills use 1300 × 683 at DPR 1. Sam's reconstructed camera uses a 596 m orbit. The normal close cameras use 150 m or 190 m.

| View | Draws, base → head | Triangles, base → head | Programs | Geometry MB | Post-GC heap MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| High default, day | 197 → 197 | 3,829,689 → 3,829,873 | 95 → 95 | 210 → 210 | 344 → 344 |
| High default, night | 222 → 222 | 3,834,344 → 3,834,344 | 95 → 95 | 209.3 → 209.3 | 343 → 342 |
| High board, day | 436 → 436 | 6,685,261 → 6,685,133 | 93 → 93 | 209.7 → 209.7 | 343 → 343 |
| High board, night | 482 → 482 | 7,075,421 → 7,075,421 | 93 → 93 | 209 → 209 | 342 → 342 |
| Low district, 190 m | 91 → 91 | 1,812,763 → 1,812,615 | 80 → 80 | 155.1 → 155.1 | 302 → 302 |
| High district, night at 190 m | 125 → 125 | 4,386,844 → 4,390,422 | 95 → 95 | 236.1 → 236.4 | 376 → 377 |
| High market, 10 pm at 150 m | 146 → 146 | 4,065,569 → 4,069,147 | 94 → 94 | 235 → 235.2 | 373 → 374 |
| High district, 596 m at 22:00 | 115 → 115 | 2,390,311 → 2,393,889 | 94 → 94 | 234.4 → 234.7 | 374 → 374 |
| High Stove Works, 190 m at 22:00 | 147 → 147 | 5,284,361 → 5,287,939 | 94 → 94 | 235.5 → 235.7 | 374 → 375 |
| High Gravel gateway, 150 m at 22:00 | 48 → 48 | 618,100 → 621,678 | 94 → 94 | 234.3 → 234.6 | 373 → 374 |
| High Butler frontage, 150 m at 22:00 | 47 → 47 | 631,905 → 635,483 | 94 → 94 | 235.9 → 236.1 | 375 → 376 |
| High Stove Works passage, 150 m at 22:00 | 94 → 94 | 3,033,727 → 3,037,305 | 94 → 94 | 235.9 → 236.1 | 375 → 376 |
| Low district, 190 m at 22:00 | 96 → 96 | 1,856,304 → 1,856,156 | 80 → 80 | 154 → 154 | 300 → 300 |

[PR 929](https://github.com/samsolomon/sim-atlanta/pull/929) records the three matched Low east-walk peak measurements on each revision.

The three daylight Low district post-GC samples measured 302, 302, 302 MB and 302, 302, 302 MB on main and the branch respectively. The 190 m night district view adds 3,578 High triangles for the complete PR. The evening revision moves existing lower panes into the existing warm-window batch. Its selections leave the garage voids, office windows and upper transoms dark. The base and branch used the same row inputs, restaged both the East and Midtown packs and ran `pnpm data:bake`.

The full local suite passed 20 Rust, 41 Python, 2,336 web and 10 Worker tests. The web suite skipped two tests. The production build generated 253 static share entries. Low uses the existing storefront window preset, with more occupied bays at ground level than in the offices. The final review verdict is recorded in PR 929. [District at 22:00](../log/krog-district-stove-works/district-night.jpg) · [Stove Works at 22:00](../log/krog-district-stove-works/stove-night.jpg)

For deploy, run `pnpm data:bake`, rebuild `web/dist` and redeploy the Worker assets. The lead owns the merge and the go for Junction, Studioplex and SPX Alley.
