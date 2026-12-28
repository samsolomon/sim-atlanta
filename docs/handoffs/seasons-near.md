# Buckhead near trees · 27 December 2026

Refs #1308. Codex prepared `samsolomon/seasons-near` at runtime `a981f08ca` on `fd54df201`. The lead owns review, publication and device qualification. The shipping build leaves the strip off.

[Winter compared with main](../log/seasons-near/06-main.webp) · [Veil and circle](../log/seasons-near/01-winter.webp) · [Approach](../log/seasons-near/04-approach.webp) · [Spring](../log/seasons-near/03-spring.webp) · [Outer edge](../log/seasons-near/02-edge.webp) · [R16](../log/seasons-near/05-handover.webp)

## What to look for

In a camera-test build with the [stage 2 pin and data](seasons-strip.md), use `?view=city&q=low&clean&east=1&eastfar=all&weather=clear&speed=0.001&t=2027-01-04T14:00:00-05:00&cam=913,-6656,0,53,540`. Repeat on High. Chrome at 1280 × 800, DPR 1. Start on the wide board to let R16 and the four east far forms settle, then move to the target. The close frame is `913,-6602,0,53,150`.

* Winter uses a thin trunk and a warm grey-brown veil at City opacity (30% on this base, following the shared VEIL constant). It sits at the same height as the neighbouring branching crowns. The 50% ground-circle study put a dark disc under each tree, especially on Low. The selected veil preserves the ink mask, skips depth writes and uses ten faces, exactly the cost of the solid crown it replaces.
* Pick Spring, day 93, and compare with `913,-6330,0,53,540` on R16. Both draw City's mapped clumps with the same fresh leaf colour (`#b6d872`), species seed, flower timing, Lambert material, sun and final grade. The local night wash has no daytime contribution. Ground, density and neighbours differ. The darker angular crowns around the clumps make the lime more conspicuous. The City stand is also bright. Bright green pixels in the samples had median green values of 207 in City and 200 on the strip on Low, and 206 on both sides on High. There is no separate strip tint.
* Look east at `913,-6735,90,53,540` on days 195 and 312. A single ranking at admission favours large projected crowns near the camera, with seeded thinning over the last 170 m. It stays fixed while panning inside the selection. In successive 50 m bands north of the join the detailed counts were 45, 53, 49, 42, 11, 0 on Low and 190, 180, 188, 177, 65, 0 on High. There is still a difference in shape between adjacent individual trees.

## Ownership and cost

The same v2 mesh supplies the buildings, tree run and lamps. Retain the index tail for replay. Rebuild just the drawn range and colours on season changes. Selected trees use the City tree builder and the actual day. Smaller trees follow the sampled far calendar. The compact suffix relies on the current face order, trunk colour and lamp marker. Recheck the corpus test whenever the packer changes. Both tiers agreed on all 14,196 dominant trees and their far positions and radii across 72 meshes.

| Added cost over the original sharp trees | Low | High |
| --- | ---: | ---: |
| Trees upgraded at the winter camera | 200 of 927 | 800 of 2,825 |
| Winter triangles | 29,704 | 119,064 |
| Spring triangles | 34,884 | 188,328 |
| Summer triangles at the edge camera | 17,240 | 121,520 |
| Autumn triangles at the edge camera | 20,092 | 132,184 |
| Instance bytes in winter, CPU plus GPU | 382,656 | 2,025,600 |
| Instance bytes at leaf-out | 386,000 | 2,047,184 |
| Reserved triangles including all other charges at the winter camera | 819,348 | 1,032,542 |
| Remaining against the tier limit | 680,652 | 4,467,458 |

Triangle deltas count each instance and its shadow pass where enabled and subtract the original 13 faces per selected tree. The smaller veil breaks even. The peak measured addition was ten draws. Admission reserves eleven and prices every upgraded tree for a broadleaf with branches, clumps, veil and azalea together, 207 Low or 287 High extra triangles. The ledger also covers matrix buffers, prototypes, saved indices and records. Smaller stages get a shorter prefix of the same ranking. An atlas remains visible if the whole ticket cannot fit.

## Sharing the ring

The ledger charges the full train fleet first (95,240 triangles). The remaining ring has room for at most 200 Low or 800 High detailed trees. Each upgrade reserves 207 or 287 triangles plus a half-tree margin **once per ring** (104 or 144 triangles). At the tightest Low crossing 105 upgrades would bring the total to 1,499,907. The actual crossing keeps the atlas there with zero upgrades.

The visible model owner calls `runtime.shareTreeBudget(() => totalTriangles)` before drawing its full models. Pass a single aggregate for all visible landmarks and cars on that selection, including any shadow triangles. Their buffers and draws still need their own reservations. Submit again when the selection changes, and pass zero to give the triangles back. If the method returns false, leave the previous reservation and representation in place and retry. An oversized request needs a cheaper model. The current map has no caller because the full landmarks are still being built.

The largest projected crowns stay first. A change updates the instance counts, source indices, colours and shadows synchronously. A half-tree margin damps small increases in available budget. At admission and after a restoration the batch has a 500 ms hold. A request that would evict during the hold waits without spending its claim. A row release still takes precedence. The small-tree veil buffer covers every trunk so a winter demotion needs no allocation of a new mesh. The fixed clipping, lighting and materials reuse City programs.

Chrome at the winter camera accepted a simulated 4,700-triangle building and car. Counts went 200 → 177 → 200 on Low and 800 → 784 → 800 on High. The callback refused a repeat at 499 ms and accepted it at 500 ms. A full claim drew zero upgraded trees, then restored every one at release. Programs and textures stayed at 82 and 86 on Low, 97 and 102 on High. The exact admission, order and delay tests are in `near-trees.test.ts`.

## Combined with trains

Run `node web/scripts/tiles/join-budget.mjs PATH_TO_CAMERA_TEST_BUILD` with the pinned v2 strip. Each case starts its own Chrome process at 1440 × 900, DPR 1. Peak charges are independent maxima, including transient admission. Program counts and JavaScript heap compare the rail-packed control (`1e43065b3`, the content of #1331) → stage 3. Times are 18:02:22 UTC in March and 01:03:23 UTC in December. Ready is the first observed ready phase. Peak includes cold navigation and the 3.6 s settle. After GC is the final forced collection. These are desktop diagnostics.

| Tier | UTC | Route | Bytes | Triangles | Draws | Programs | Ready MiB | After GC MiB | Cold peak MiB | Max upgrades |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Low | 2027-03-30 | R16 | 98,849,292 | 1,469,651 | 220 | 83 → 83 | 254 → 336 | 338 → 339 | 786 → 648 | 176 |
| Low | 2027-03-30 | S1/S2 | 92,095,421 | 1,478,068 | 199 | 82 → 82 | 364 → 368 | 307 → 307 | 718 → 766 | 150 |
| Low | 2026-12-25 | R16 | 98,849,292 | 1,469,651 | 220 | 83 → 83 | 247 → 338 | 338 → 338 | 745 → 676 | 176 |
| Low | 2026-12-25 | S1/S2 | 92,072,317 | 1,435,804 | 198 | 82 → 82 | 283 → 379 | 306 → 306 | 725 → 718 | 150 |
| High | 2027-03-30 | R16 | 192,542,476 | 2,410,750 | 220 | 98 → 98 | 257 → 221 | 420 → 420 | 840 → 817 | 644 |
| High | 2027-03-30 | S1/S2 | 177,829,817 | 1,817,919 | 162 | 97 → 97 | 439 → 469 | 376 → 377 | 801 → 739 | 429 |
| High | 2026-12-25 | R16 | 192,542,476 | 2,246,126 | 220 | 98 → 98 | 223 → 464 | 424 → 424 | 893 → 823 | 644 |
| High | 2026-12-25 | S1/S2 | 177,768,409 | 1,796,126 | 162 | 97 → 97 | 468 → 467 | 381 → 382 | 823 → 794 | 429 |

An earlier 800 ms settle sometimes ended during lazy compilation. Low R16 in spring stopped at 78 and 81 programs. Both reached 83 with the longer settle. A separate allocation profile showed 661 → 647 MiB peak and 338 → 338 MiB after GC. The largest named JavaScript allocation site was the shared geometry builder’s quad emission. Three alternating cold repeats peaked at 729 → 727, 770 → 651 and 755 → 683 MiB. All three candidate peaks were outside the detailed tree lifetime. Heap collection varies between loads. These results cannot establish phone frame times.

## Crossing evidence

The Studio archive `seasons-near/stage3-final/` holds `south.mp4`, `north.mp4`, their `-small.mp4` copies and the frame logs. Both silent pans run 20 seconds, z −6850 to −6210 and back, x 1000, bearing 0°, tilt 53°, 540 m. One second at each end brackets 18 seconds at 35.6 m/s. Chrome captured 221 and 236 frames resampled by timestamp to 24 fps at 1280 × 800 and 15 fps at 640 × 400. The change of detail is visible. All 1,199 southbound and 1,202 northbound animation samples had one owner per tile. Northbound the atlas held alone for 148 ms before the first 176 upgrades. The clips and sheets show the four visual changes at `ed129e322`, without simulated landmark reservations.

## Release

Run `pnpm data:bake` for the downtown fingerprint and rebuild the client with the existing v2 pin. No new texture, feed or service. Reverting the client restores the previous sharp trees on the same assets. Placement uses existing mapped trees north of the join.
