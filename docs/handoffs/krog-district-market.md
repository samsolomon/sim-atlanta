# Krog district PR 1 · Krog Street Market

The Krog district worker owns the market branch. The model revision is `fd8b5c33c`, based on `8fc7bfe39`. The coordinator owns the merge decision and the go for Stove Works, Gravel and Butler. The [field report](../landmarks/krog-district-plan.md) was cherry-picked into this branch. The original plan branch is unmerged.

At 150 m, the hall has dark steel window grids below a pair of pale, glazed roof monitors. The west patio awning runs under the iron link. The entrance sign retains its approved tint. Lighted lower panes follow the night photograph, with their precise positions estimated. Low gets a pale roof, darker brick, a sparse window pattern, painted paving, parking stalls, planted edges and their curb outlines. See the [photo comparisons and estimates](../landmarks/krog-street.md) and [four camera pairs and Low arrival](../log/krog-district-market/README.md).

## Measurements

The comparison used production builds with restaged east rows, regenerated bakes, pinned clocks and separate clean Chromium processes. The four High default and board captures use 1440 × 900 at DPR 2. Both market measurements use 384 × 692 at DPR 1 with east-s9 resident. The triangle column uses the performance summary’s triangle count. The Low walk crosses northern rows. The Low close sample measures the market with S9 mounted.

| View | Draws, base → head | Triangles, base → head | Programs | Geometry MB | Post-GC heap MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| High default, day | 197 → 197 | 3,817,258 → 3,817,258 | 95 → 95 | 209.3 → 209.3 | 343 → 343 |
| High default, night | 222 → 222 | 3,821,521 → 3,821,521 | 95 → 95 | 208.6 → 208.6 | 342 → 342 |
| High board, day | 436 → 436 | 6,674,820 → 6,674,820 | 93 → 93 | 209.1 → 209.1 | 343 → 342 |
| High board, night | 482 → 482 | 7,064,940 → 7,064,940 | 93 → 93 | 208.4 → 208.4 | 342 → 343 |
| Low market, 150 m | 46 → 46 | 518,737 → 518,737 | 80 → 80 | 153.8 → 153.8 | 300 → 300 |
| High market, night at 150 m | 70 → 70 | 993,467 → 994,439 | 95 → 95 | 234.5 → 234.5 | 374 → 374 |

Two Low east walks peaked at 347, 347 MB on main and 347, 347 MB on the branch. The median peak change was +0 MB.

Three close Low post-GC readings were 300, 300, 300 MB on main and 300, 301, 300 MB on the branch. Both medians were 300 MB. On the pre-fold main, default day and night were 99 → 99 programs, both boards were 94 → 94, and Low geometry was also 153.4 MB.

The market finish emitted 3,190 → 4,162 High triangles (+972) across the existing structure and lighting batches. Its Low finish emitted 90 → 90 triangles. The wall colours and procedural facade style share the existing vertices. The lot and forecourt paint use the same S9 canvas on both tiers.

The full local suite passed 20 Rust tests, 40 Python tests, 2,322 web tests and 10 Worker tests. The staged Midtown foundation test ran, so its unstaged-data placeholder was skipped. The production build generated 253 static share entries. Deploy with `pnpm data:bake`, rebuild `web/dist`, and redeploy the Worker assets. Existing row inputs suffice.
