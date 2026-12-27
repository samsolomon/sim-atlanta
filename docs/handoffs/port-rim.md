# Far ground at the Buckhead join

Refs #1309. The Studio lead owns review and integration. Branch `samsolomon/port-rim` starts at 415e905d2. Normal builds leave the strip off. Rebuild the camera-test candidate with the paired index. This change reads the existing pinned cover and adds no downloads.

[Ink on](../log/port-rim/ink.webp) · [Ink off](../log/port-rim/plain.webp). Compare the same 1440 × 900 camera at (1000, −6525), north, 53°, 540 m and (960, −6521), west, 70°, 175 m. Both tiers use 8 November 2026 at 14:00 Atlanta time. The black thread and brown wedge disappear. A change in ground colour and shading remains visible.

The ordinary 40 m far cells missed the 5 m profile by up to 3.375 m in R16 and 3.575 m in S1. Split only the north triangle of each boundary cell, keep the other three sides and drop the internal north wall. The 20 m end cell gets four segments. The two meshes gain 787 land faces and lose 226 skirt faces. Reserve 123,228 bytes and 787 triangles in the shared ledger without credit for those removed faces. No new draws, programs or textures.

From web, run `CITY_STRIP_ROOT=<paired release> pnpm exec vitest run src/city/tiles/rim.test.ts` with the ground bake present. The indexed edge check covers every interval from x −1000 to 3500. It fails above 5 cm and rejects gaps, duplicate spans, inconsistent cover vertices and inverted faces. CI without the candidate still exercises both full widths on uneven synthetic ground. The actual data test failed by 3.375 m before the change.

The next pass must match sharp ground, backing during loading, paint and transport contacts. The separate deferred-opening branch creates the bridge before the atlas exists. At integration, install the rim when the atlas publishes and handle rows that were already drawn before it arrived. Check Retry and the ordinary exterior when no strip opens. No timed or phone claim here.

Actual 0.17 h elapsed against 4–7 h estimated, including overlapping lock queues of up to 112 s and 160 s for the final render set. The full pass estimate is 12–20 h. Fresh data:bake, pnpm build and tsc passed. The local share previews had no API proxy. The focused suite passed 180 with one optional TILE_INDEX test skipped. The paired candidate check ran. All twelve before/after pairs had identical poses. Studio jumps to both sharp areas landed at both tiers.

### Review round 1

At x −1000 the side wall used −87.5 m where the new ground corner was −87.6 m. The test now compares each indexed land corner with its side wall top. It failed there on the paired release, and also failed on both synthetic rows with deliberately different east and west heights. This release already agreed at x 1800 and 3500. Check both bearings (±90°, 70°, 175 m) at all three x values from z −6500 and −6525. The latter exposes far R16. The exterior plinth still has two shades of brown.

No far rail height consumer stands on this band. City retains that sampler for the two Hulsey rows. The R16 and S1 ground sampler now follows the fine triangles. A separate 20 cm sweep of baked footprints found two newly exposed R16 wall bases, by 0.40 m and 0.34 m. The test checks the first 40 m of each row. The walls now extend underground to the lowest corner of the cells under their footprint. Roof elevations and window datums stay put.
