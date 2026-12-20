# Bill Kennedy Way · #1143

I-20 worker · branch `samsolomon/i20-kennedy-bed` · runtime 1b212d292 on f2221b8e8, grid test 8de61bedd. [Deck](../log/2026-12-19-kennedy-deck-day.jpg) · [Cut](../log/2026-12-19-kennedy-cut-day.jpg). The stills isolate Kennedy before the freeway paint change in #1162.

Release requires `pnpm data:bake` and `pnpm build`. Preserve both east-s11 ground passes from #1160 and this branch. The test uses the production grid loader. After #1160 it warns only at the independent U-turn south end. Share the receiverContinuity check with #1154 on integration.

53 focused tests passed, plus 61 in a scratch integration with 459f0e773. All 34 perf entries passed. High east walk peaks 451/443 → 456/457 MiB, with 424 MiB retained throughout the paired endpoints. The route does not mount S11. Check the combined release margin before approval. No ceiling changes.
