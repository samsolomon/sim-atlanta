# Release 52 · 16 December 2026

The release52 integrator packaged main `7c549ddc20160eca48d5d8a9616654084bc2218a`. The coordinator owns the A16 gate and deployment. Rollback is R51, Worker `0662dd74-f5bf-457a-b473-6ebdfe065424`. No deployment performed.

Under `~/Developer/releases/`, see `sim-atlanta-release-7c549ddc/RELEASE.md`, `A16.md` and `smoke/` for the paired results, matched frames and all 29 preview comparisons. The full archive is 79,575,997 bytes and the R51 delta is 28,769,015 bytes. Both checksums passed. Applying the extracted delta to the extracted R51 archive reproduced all 528 files exactly.

- `sim-atlanta-release-7c549ddc.tar.gz` SHA-256 `603a586de3e21c1fa9b3425c3123f34f122b78c9b0c85d4fe342df81716a1c3d`
- `sim-atlanta-delta-c7d9b42e-7c549ddc.tar.gz` SHA-256 `c7278c9c789e9af003a0de2ab3419352cc0613ad85c57a3114f291f0538ae125`

Strict suite, type check, build, road lint (631/1632 both tiers) and 33 performance entries plus sweeps passed. High visit 98 programs. Low north hit 33.857 s in the full run. Under the coordinator's paired rule it cleared at 27.654 → 27.949 s (+1.07%). All four ready medians were within 3%, largest +2.77% High board. High east paired heap fell 456 → 447 MiB peak and 453 → 426 after GC. The quiet flag and Studio ticket are released. The phone comparison should check Midtown, Brookwood and east walk before deployment.
