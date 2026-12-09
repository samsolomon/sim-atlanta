# Green roof follow-up

The green-roofs worker owns the sweep, implementation and checks. The City coordinator owns integration. The matched comparison uses main at `12e9926b6` and the roof-only implementation at `ab070d500`. The PR branch `green-roofs-everywhere` was rebased onto the ramp landing merge at `b3a44794e` to preserve both build-log entries.

## Roof audit

A 1 m orthographic raster used actual roof-facing triangles across 25 City areas on both tiers, decoded all 11 staged east far packets, and rendered the East Portal vignette. A second Low pass explicitly built the runtime colored far forms for all 25 areas. Those had zero green flags and matched byte for byte. The [audit table](../log/green-roofs-everywhere/roof-audit.md) links the mapped tags, aerials and public photos for the flagged surfaces. The [board flag map](../log/green-roofs-everywhere/orthographic-board.png) shows the High and Low scan.

| Source | High before → after | Low before → after |
|---|---:|---:|
| Downtown retaining-terrace top in the optional colored landmark boxes | 1 → 0 green proxy (564 → 0 pixels) | 1 → 0 green proxy (576 → 0 pixels) |
| Green wall used as roof when a sample is missing | 0 → 0 board footprints | 0 → 0 board footprints |
| Every other audited area, before and after | 0 changed roof pixels | 0 changed roof pixels |

The wall and bed shared a mesh. The optional box picked the planted bed as its cap, so the terrace now supplies its sampled stone cap colour to that box. Generic boxes convert a missing roof sample inherited from a distinctly green wall to a neutral tone at the same luminance. Explicit and sampled roof finishes retain their colours, including the real shipping-room lawn at Ponce City Market. The [orthographic diff](../log/green-roofs-everywhere/orthographic-terrace.png) shows the one changed footprint on both tiers.

## Matched views

The terrace sits at `cam=-833,-1044,180,20,400` in the optional colored box view. The matched 1,000 × 760 browser crops used pinned time with colour grade and GTAO disabled. Every changed pixel in the crop lies on the proxy top, with 13,851 changed pixels by day and 13,355 at night. The larger night frame also has moving road traffic outside the crop. [Before, after and exact diffs](../log/green-roofs-everywhere/terrace-before-after.png). [Daylight camera](http://localhost:5317/?view=city&q=low&perf=silent&farlandmarks=1&farm=0&speed=0&cam=-833,-1044,180,20,400&t=2026-11-20T14:00:00-05:00) · [Full night camera](http://localhost:5317/?view=city&q=low&perf=silent&farlandmarks=1&farm=0&speed=0&cam=-833,-1044,180,20,400&t=2026-11-20T22:00:00-05:00)

| Production preview | Programs | Draws | Triangles | Geometry MB | Heap after GC MB |
|---|---:|---:|---:|---:|---:|
| High Centennial day | 95 → 95 | 188 → 188 | 3,779,272 → 3,779,272 | 208.9 → 208.9 | 342 → 342 |
| High full board night | 93 → 93 | 482 → 482 | 7,017,374 → 7,017,374 | 208.7 → 208.7 | 342 → 342 |
| Low boxed terrace day | 80 → 80 | 50 → 50 | 1,122,812 → 1,122,812 | 147.6 → 147.6 | 287 → 287 |
| Low boxed terrace night | 80 → 80 | 50 → 50 | 1,122,812 → 1,122,812 | 147.6 → 147.6 | 287 → 286 |
| Low Centennial day | 80 → 80 | 164 → 164 | 1,768,424 → 1,768,424 | 143.6 → 143.6 | 277 → 276 |
| Low full board day | 79 → 79 | 338 → 338 | 1,711,218 → 1,711,218 | 115.7 → 115.7 | 277 → 277 |

The Low phone captures at 384 × 692 measured peak live heap of 277 → 276 MB at Centennial and 277 → 277 MB on the full board preset. Peak geometry also matched the table at both cameras.

The High browser controls used pinned daylight, `speed=0` and `nopass=grade,gtao`. The default Centennial opener and full-board preset each had zero differences above 12/255 across 574,115 unmasked pixels. The board matched exactly. Centennial’s largest channel difference was 6/255. The orthographic audit also covered the opt-in east rows that the default board does not mount. [Browser control diff](../log/green-roofs-everywhere/browser-control-diff.png)

## Checks and deployment

Full `pnpm test` passed, including 20 Rust tests, 40 Python checks, 2,325 web tests in 444 files and 10 Worker tests. One web test skipped according to the suite’s own conditions. Full `pnpm build` passed and generated 253 static share entries. Both revisions passed `pnpm data:bake`.

All 11 colored east far files, all three white placeholder files, both Brookwood South baked ground packets and all 25 source ground grids are byte-identical. Only the two downtown transport-bake headers differ after decompression. Each payload is byte-identical after byte 74.

With staged release data available, run `pnpm data:bake` to refresh the downtown transport fingerprints and `pnpm build` to produce `web/dist`. For the approved release, `pnpm run deploy` handles that build and publishes the Worker assets. Fresh release checkouts can run the standard `pnpm data`, which stages and bakes as part of its normal workflow. This change alters no source dataset, so an already staged release needs no staging command or raw-data rebuild.
