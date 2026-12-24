# Rail kit · K1 · 24 December

Astra owns [draft #1235](https://github.com/samsolomon/sim-atlanta/pull/1235) on `samsolomon/rail-kit-k1`. Studio lead owns integration. Refs #1157, #1228. The implementation at `5f9950c89` is unchanged since Sonnet's MERGEABLE review. Its base is `0f740652f`.

* [Fork study](../log/rail-kit-k1/paths.png), [R16 by day](../log/rail-kit-k1/armour.png), [full night](../log/rail-kit-k1/night.png) and [control results](../log/rail-kit-k1/controls.json).
* From web, `pnpm exec tsc -p scripts/rail-kit` and `pnpm exec vitest run --config scripts/rail-kit/config.ts` passed (27 tests). No production import. Both tiers add zero geometry and draws.
* Both full builds passed with the same staged data, no optional art map and I285_TILES unset. All 457 non-preview files matched. Compare regenerated social JPEGs separately because their grain advances with animation time. Both builds had the same local API proxy warnings without a worker.
* Chrome controls use a 960 × 600 viewport, seed 814, paused timetable, animation timestamp 120000 ms after settling, fresh shadows and only the City canvas visible. Each comparison uses the same URL on both sides. The JSON records the URL and matching SHA-256 digests of sorted program keys, unique resource URLs, counts by category and pass, and uncompressed RGB. Counts include empty submissions separately from counted draws. The day and night December close-ups show the existing 98/83 programs on both sides. November R16, default, traffic and Christmas show 97/82.
* Separate launches initially produced edge differences. Repeat with `slice=0` for deterministic build order, as in share previews, and allow panel layout to refresh before sampling. The raw sliced runs matched shader keys, loaded URLs and scene draw counts. No image tolerances. A three-draw difference in one close-up came from the panel blur post-pass while hiding controls.

Next, verify final CI and send the head to Studio lead. K2 is stacked separately. Keep K outside src until promotion. No B work authorised.
