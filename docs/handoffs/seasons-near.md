# Buckhead near trees · shape decision · 27 December 2026

Refs #1308. Codex owns the mock on `samsolomon/seasons-near` from `82759615d`. The lead owns review and publication. Sam chooses the shape before implementation. Both choices need seasonal colour. No runtime, data, switch, ceilings or deployment changed.

[Winter arrival](../log/seasons-near/00-winter-arrival.webp) · [Low](../log/seasons-near/01-low-winter.webp) · [High](../log/seasons-near/02-high-winter.webp)
[Leaf-out Low](../log/seasons-near/03-low-spring.webp) · [High](../log/seasons-near/04-high-spring.webp) · [Summer Low](../log/seasons-near/05-low-summer.webp) · [High](../log/seasons-near/06-high-summer.webp) · [Autumn Low](../log/seasons-near/07-low-autumn.webp) · [High](../log/seasons-near/08-high-autumn.webp)

## What the stills show

I used the stage 2 comparison at `44fc3e213` with its v2 pin on both sides. Its near meshes match main. The shipping build keeps Buckhead off. These are local Vite renders in Chrome at 1280 × 800 and DPR 1. The clock stays at 4 January 2027, 14:00 EST, clear, speed 0.001, clean, east=1 and eastfar=all. Winter uses Auto. The other sheets use days 93, 195 and 312 through the season control. Cameras are `913,-6656,0,53,540` and `913,-6602,0,53,150`. The close frame moves 54 m south to show the stand nearer the join. The arrival comparison holds the detail fetch at 540 m.

The temporary browser mock reads the original tree records for 38/31 and 39/31. It removes the selected 13-triangle trees from the draw range and uses City's World tree builder with three or eight octahedron clumps, tapered limbs, winter veils and pine tiers. A single cap spans both tiles. Seeded selection favours larger crowns, the focus tile and proximity to z −6500, thinning out by 300 m. Remaining trees keep their angular shape with seasonal far colours and a lighter opaque winter fill. Those pale facets are still conspicuous through the branches. Spring clumps are brighter than the surrounding greens. The ground seam is separate.

## Cost of the decision

| Season | Low extra triangles | High extra triangles | Extra draws including shadows |
| --- | ---: | ---: | ---: |
| Winter | 29,604 | 118,984 | 9 |
| Leaf-out | 34,532 | 187,716 | 10 |
| Summer | 17,368 | 121,488 | 6 |
| Autumn | 20,344 | 131,656 | 9 |

These are measured instance counts times prototype triangles including a second pass for shadow casters, less 13 per removed crown and trunk. The mock attaches after admission, so I add its charge separately. The two loaded tiles cost 682,604 triangles including shared reservations on Low and 707,558 on High. With leaf-out that gives 717,136 and 895,274, leaving 782,864 and 4,604,726 respectively. The earlier wider walk peaked at 1,438,976 and 2,419,813. Adding the measured leaf-out deltas to those peaks as a stress estimate leaves **26,492 Low** and **2,892,471 High**. The walk was not rerun with production admission.

Low stayed at 83 programs and 86 renderer textures, High at 98 and 102. There is no program headroom against the strip checks. The first attempt added three programs per tier until the trees got City's four clipping planes and shadow clipping. Instance arrays counted once per unique buffer, doubled for CPU and GPU, cost 264,000 and 1,664,000 B for 200 and 800 trees. Spring azaleas raise these to 267,800 and 1,685,584 B. This excludes records, prototype geometry and scratch. No credit for removed vertex storage.

## What could bind first

On the camera route through R16 at 1000, −6360 the unmodified ledger peaked at 1,350,886 Low and 2,150,886 High, leaving 149,114 and 3,349,114 triangles. Those reservations occur before the mock mounts. The same Low peak already reserves 102,724,436 B of 98 MiB and 212 of 220 draws. Only 36,012 B and eight draws remain there. A full tree batch cannot stay allocated through that handover without savings. Release it or keep the lighter crowns until the next batch fits. Count outgoing and incoming trees together. A real implementation must prove this on transitions, including cancelled requests and changes of season.

Allow **1.25–2.25 more builder-hours** for the capped version. Budget 0.25–0.45 h for records, repacking and reader checks, 0.35–0.60 h for the shared tree generator and disposal, 0.25–0.50 h for admission and swaps, and 0.40–0.70 h for visual, timing and rollback checks. The largest uncertainty is whether ownership can transfer without a visible step or a second batch. This excludes review queues, waiting for Studio, and the separate ground rim.

Across 32 settled frames the renderer reported at most 819,306 triangles Low and 1,925,977 High, leaving 680,694 and 3,574,023 against the respective ceilings. These individual frames exclude cached shadow work. Use the shadow-inclusive charges above for admission. All nine sheets were opened at full resolution and total 1,729,798 B. Mock time was about 0.15 builder-hours (17:24–17:33 EST), including captures and inspection. Untimed Studio tickets only. No full build or push. Rebase the evidence onto main once PR #1326 lands.
