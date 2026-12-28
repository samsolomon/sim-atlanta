# R16 rail packing · 27 December 2026

Refs #1308. Codex owns `samsolomon/seasons-railpack`, rebased onto main `844a0014c` after [Low replay](seasons-lowrelease.md) and the [Lindbergh crossings](p0-portals.md). Rail runtime at `041eeaaba`. The lead handles review and publication. Run `pnpm data:bake` before rebuilding the app. Roll back the app and its generated proof together. The existing v2 strip assets remain valid.

## Visible change

[North Line and Norcross at 20 m](../log/seasons-railpack/close.webp) · [Both tiers at 540 m](../log/seasons-railpack/join.webp)

The existing geometry packer writes normalised signed bytes for normals and unsigned bytes for colours on the two R16 rail meshes. Position arrays stay Float32. Before and after SHA-256 hashes of the raw position arrays matched for both meshes at both tiers. Maximum displacement was zero. No train position, gauge, material, lighting, tie spacing or deck geometry changed.

On ordinary City with the strip off, use `?view=city&dev&mindist=20&clean&q=low&weather=clear&speed=0.001&t=2027-03-30T14:00:00-04:00&cam=1200,-6150,0,53,540` and repeat on High. At 20 m use `1361.41675,-6346.19054,110,53,20` and `989.02,-5954.93,130,53,20`. Chrome 1280 × 800, DPR 1. Both captioned comparisons were opened at full size. Rails stay separate from the sleepers, the bridge deck stays in place and the same existing terrain lines appear alongside the track. The stills have some grain variation.

## When the smaller reservation applies

`pnpm data:bake` stages a measurement for Low, keyed to the transport code fingerprint, neighbourhoods, Brookwood Station and R16 input files. The camera-test candidate accepts only the exact measured tuple for that fingerprint. The CI test independently recomputes both validation passes, before and after the north extension is built, across days 0 through 366, three canopy settings and both far forms. It checks the tuple against the source and the 50 MiB and draw bounds. Missing, changed or stale proof, the old ground path and the unpacked study retain the prior ticket. Runtime validation still accounts for any overage. High keeps its prior ticket. Ordinary City has no strip ticket.

| Low R16 maximum | Before packing | After packing |
| --- | ---: | ---: |
| White far forms, bytes | 54,994,516 | 50,639,524 |
| Coloured far forms, bytes | 56,269,760 | 51,914,768 |
| Triangles before the winter update | 823,525 | 823,525 |
| Draws | 102 | 102 |

The later [winter veil update](winter-point.md) lowered the verified Low R16 maximum to **816,169 triangles**. Bytes and draws stayed unchanged. The combined run below records the original packing comparison.

At 52,428,800 B the verified ticket covers the larger case with 514,032 B of margin. It charges the peak triangle count up front and keeps all 110 draws. The validation metric counts distinct geometry buffers twice plus the mipmapped GPU maps. It does not measure transient allocator peaks.

## Combined check

The [eight-case run](../expansion-checklist.md#combined-join-budget-for-every-strip-pr) includes seasonal far circles, the complete 95,240 triangle fleet reserve and every other charged layer. Figures are independent maxima. Low returned to S1 with S2 held. High let S2 go. A ninth Low spring run with `perf=silent&whitefar=off` also reached x 1000 and validated 51,914,768 B.

| Tier and route | Spring bytes | December bytes | Spring triangles | December triangles | Spring / December draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low R16 | 99,349,332 | 99,349,332 | 1,469,651 | 1,469,651 | 220 / 220 |
| Low S1/S2 | 85,731,328 | 85,697,584 | 1,478,068 | 1,435,804 | 199 / 198 |
| High R16 | 193,042,516 | 193,042,516 | 2,410,750 | 2,246,126 | 220 / 220 |
| High S1/S2 | 145,791,677 | 173,093,793 | 1,817,919 | 1,796,126 | 162 / 162 |

Low has **3,411,116 B** free at R16. Every draw is occupied there. The worst Low triangle headroom is still 21,932 at S1 in spring. High December overlapped another staging job at S1 completion. Keep its higher measured figure in future comparisons.

## Live City with the strip disabled

Ship this on its own. The two rail meshes together save just over 2 MiB on the CPU and the same again on the GPU whenever R16 is present. Nothing changes in the train fleet, draw count or triangle count. The measured heap reduction agrees with the geometry accounting.

| Tier | Ready heap before → after (MiB) | Median backing storage saved (B) | Rail CPU bytes before → after | Resident bytes saved (CPU + GPU) |
| --- | ---: | ---: | ---: | ---: |
| Low | 334.241 → 332.279 | 2,178,345 | 4,354,992 → 2,177,496 | 4,354,992 |
| High | 415.021 → 412.931 | 2,194,768 | 4,389,552 → 2,194,776 | 4,389,552 |

Each cell for heap or backing storage is based on three runs per version and tier, alternating order on the 540 m spring camera. Fresh Chrome profiles all reached 13 areas including R16. Wait 5.3 s after both ready and R16, collect garbage, read Chrome usedJSHeapSize and CDP backingStorageSize. These counters overlap. The resident saving counts geometry buffers twice using the strip ledger convention. Browser heap can vary slightly between runs.

TypeScript, a fresh bake and 109 focused tests passed with one skip. The live comparison and original combined check used runtime `87ecc6c61` on `4def393b8`. The timed Low and High R16 entries passed with no retries, 123 ms and 0 ms longest tasks, and zero late programs on either sweep. Low reported 344 MB after GC, 4 MB over the target. High reported 438 MB. This was a targeted measurement. The first handoff took 0.15 builder-hours including queue time.

After replay review round one, the restacked runtime passed a fresh bake, TypeScript, 106 focused tests with one skip and all eight combined camera rows. Every reversal validated and mounted S1 and reached (2000, −6900). Both High S1/S2 runs measured 138,516,564 B this time. Retain the larger previous figures in the table. Restacking and rerunning added 0.04 builder-hours. The lead owns the separate review and publication. The seasonal near-tree changes remain parked for the next stage.

## Garson Drive after replay merged

[Winter, summer and back on Low and High](../log/seasons-railpack/garson.webp)

At `eb4d18070`, open the camera-test build at `?view=city&q=low&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=0.001&cam=1920,-7244,32,64,170&t=2027-01-08T19:04:00Z`. At 1440 × 900, DPR 1, choose winter, summer and winter again without reloading. Wait for every atlas cell to finish each time. Repeat at 2400 m, then in a fresh High session. The first trial at 1600 m still showed sharp ground. At 2400 m the atlas owned the Garson leaf on both tiers.

The full-size comparison shows the raised deck with no duplicate painted crossing below it. The atlas sample at the bridge centre (1923, −7244) stayed #958e79 in all twelve frames. Low retained zero RGB bytes, High 931,815 B. The sharp trees still have the earlier fixed colours pending stage 3.

The regression test uses the real Low runtime, atlas and replay with a synthetic 36-cell bundle and a canvas spy. It checks the live byte total during every PNG read and the release afterwards. Removing the reload argument caused 36 unexpected RGB reads. Setting the encoded reservation to zero also failed the test. Both mutations were reverted.
