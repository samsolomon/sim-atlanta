# Buckhead near trees · 27 December 2026

Refs #1308. Codex owns stage 3 on `samsolomon/seasons-near`, rebased on `76a06e7d9` after PR #1326. Runtime evidence at `675b142cc`. The lead owns publication and integration with trains. The default build leaves the strip off.

[Winter treatments](../log/seasons-near/01-winter.webp) · [540 and 150 m](../log/seasons-near/04-approach.webp) · [Spring on both sides](../log/seasons-near/03-spring.webp) · [Summer and autumn along the edge](../log/seasons-near/02-edge.webp) · [Original mock](../log/seasons-near/00-winter-arrival.webp)

## What to look for

In a camera-test build with the [stage 2 pin and data](seasons-strip.md), use `?view=city&q=low&clean&east=1&eastfar=all&weather=clear&speed=0.001&t=2027-01-04T14:00:00-05:00&cam=913,-6656,0,53,540`. Repeat on High. Chrome at 1280 × 800, DPR 1. Start on the wide board to let R16 and the four east far forms settle, then move to the target. The close frame is `913,-6602,0,53,150`.

* Winter uses a thin trunk and a 30% warm grey-brown veil. It sits at the same height as the neighbouring branching crowns. The 50% ground-circle study put a dark disc under each tree, especially on Low. The selected veil preserves the ink mask, skips depth writes and uses ten faces, exactly the cost of the solid crown it replaces.
* Pick Spring, day 93, and compare with `913,-6330,0,53,540` on R16. Both draw City's mapped clumps with the same fresh leaf colour (`#b6d872`), species seed, flower timing, Lambert material, sun and final grade. The local night wash has no daytime contribution. Ground, density and neighbours differ. The darker angular crowns around the clumps make the lime more conspicuous. The City stand is also bright. No separate strip tint.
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
| Instance bytes in winter, CPU plus GPU | 357,056 | 1,923,200 |
| Instance bytes at leaf-out | 360,400 | 1,944,784 |
| Reserved triangles including all other charges at the winter camera | 724,004 | 937,158 |
| Remaining against the tier limit | 775,996 | 4,562,842 |

Triangle deltas count each instance and its shadow pass where enabled and subtract the original 13 faces per selected tree. The smaller veil breaks even. The peak measured addition was ten draws. Admission reserves eleven and prices every upgraded tree for a broadleaf with branches, clumps, veil and azalea together, 207 Low or 287 High extra triangles. The ledger also covers matrix buffers, prototypes, saved indices and records. Smaller stages get a shorter prefix of the same ranking. An atlas remains visible if the whole ticket cannot fit.

## Combined with the train branch

A temporary merge of `675b142cc` and `004a24d1e` kept both runtime imports and rebaked S1 and downtown. No train code is included here. These Low ledger peaks already cover the fleet's 95,240 triangles.

| Crossing | Triangles | Spare | Bytes | Draws | Upgrades |
| --- | ---: | ---: | ---: | ---: | ---: |
| S1 holding S2, 30 March | 1,478,068 | 21,932 | 85,755,576 | 199 | 0 |
| R16, 30 March | 1,468,507 | 31,493 | 102,519,308 | 220 | 0 |
| S1 holding S2, 25 December UTC | 1,435,804 | 64,196 | 85,721,832 | 198 | 0 |
| R16, 25 December UTC | 1,446,126 | 53,874 | 102,519,308 | 220 | 0 |

The tightest triangle remainder alone would take 105 upgrades (1,499,803 total, 197 spare). A 106th would exceed the limit by ten. In the actual crossing the atlas stays up during both peaks. R16 has no spare draw and only 241,140 B left under 98 MiB. Keeping the same six 192 px cells and thirty 96 px cells but packing them into 576 × 864 saves 516,096 B. Retaining decoded paint bytes in place of JSON strings saves a further 500,040 B of reservation. No train was dropped and no limit moved.

Two silent Low recordings in the Studio evidence archive, `seasons-near/stage3/{south,north}.mp4` and `-small` copies, run 20 s each from z −6850 to −6210 and back at x 1000, bearing 0°, tilt 53°, 540 m. One second at each end brackets an 18 s pan at 35.6 m/s. Capture timestamps were resampled to 24 fps at 1280 × 800 and 15 fps at 640 × 400. The detail change is visible. All 1,110 southbound and 1,202 northbound animation samples had exactly one owner per tile. On return the atlas held alone for 183 ms between R16 releasing and the first 176 upgrades. The incoming and outgoing layers trade visibility in one synchronous publication.

## Checks and release

Run `pnpm data:bake` to refresh the downtown fingerprint. Use the existing v2 pin and rebuild the client. No new data generation, textures or services. Reverting the client restores the previous sharp crowns against the same assets. The ordinary build contains no strip mesh reader or strip URLs. The changes use only existing mapped trees north of the join.

Parked by the coordinator at 17:54 EST for the Low replay work, after about 0.30 builder-hours plus the earlier 0.15 h mock. Release tests passed (3,314 web tests and 31 worker tests), as did the build, corpus check and fresh bake. The four final sheets still need full-size signoff, a fresh cross-review and timed comparison. The queued timed run was withdrawn before use. The Low atlas packing now belongs in the replay branch. Resolve that overlap and check the new combined head before resuming.
