# Retiring the northern traffic sampler

Refs #1335. Owner is the seasons-near builder on `samsolomon/retire-sampler`, based on `a3e6c9a92`. The coordinator owns integration and the timed window. Re-bake with `pnpm data:bake` and rebuild the web app before deployment. No data contract, ceiling, shader or strip flag changes.

## Lifetime

Connector and Midtown traffic keep copies of the height function until the quiet rebuild. An axle can still cross Peachtree at z = −5700 in that interval. Returning null for the whole row could hide a straddling car. The copies now retain the exact ramp, deck and ground queries in separate scopes. Once disposed, the row no longer needs the draw meshes, normals, UVs or terrain-cut callbacks. Do not retire a surface while a hold can still revert or while another carve is possible.

## Evidence

Fresh, untimed strip-off Chrome sessions with the matching downtown transport bakes. East Walk on 28 December at 19:00 UTC, Low 384 × 692 at DPR 1, High 1440 × 900 at DPR 2. Each run took a snapshot just after R16 unmounted and the first east row mounted, then another after S3 settled. Snapshot totals sum node self sizes, including backing stores. The sampler column counts only what the old function dominates. They overlap. Snapshot collection pauses the page and misses transient peaks, so use the separate performance gate to assess headroom.

| Tier and phase | Sampler retained MiB, before → after | Snapshot MiB, before → after | Programs |
| --- | ---: | ---: | ---: |
| Low S1 | 38.748 → 10.494 | 355.615 → 331.273 | 82 |
| Low settled | old sampler gone in both | 341.253 → 341.548 | 82 |
| High S1 | 53.938 → 14.033 | 450.355 → 415.550 | 97 |
| High settled | old sampler gone in both | 430.449 → 430.333 | 97 |

The first High trial still retained 44.111 MiB through the sampler. Following its ground surface to the yield list exposed another 30.078 MiB via floor callbacks. The final version discards those after disposal. This cut addresses overlap, with little effect once the old traffic has left.

At the same paused time in clear weather, 1440 × 900 at DPR 1, the [I-85 ramp](../log/retired-r16.webp) camera `950,-5790,32,55,280` gave identical Low and High geometry hashes `82b110ba` and `608ced20`. The Peachtree camera `-197,-5700,0,55,230` gave `54a8a8d7` and `7bc356f9`. Vehicles and road contact matched by eye. Film grain and the music thumbnail vary. All four pairs matched triangle and program counts (83 Low, 98 High). A real Low R16 mount test copies the function, disposes the row and checks both heights exactly plus release of terrain attributes and cuts.

TypeScript passed, as did 67 tests in nine files after refreshing the staged ground bake. A production build with `CHECK_STRIP_OFF=1` found zero leaks in 43 outputs. Local capture logs and dominator reports are under `data/raw/near/retire` in the owner's worktree.
