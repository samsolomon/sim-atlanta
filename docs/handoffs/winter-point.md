# A lower tip for bare crowns · 27 December 2026

Refs #1332. Codex prepared this local trial on `samsolomon/winter-point`, based on the [leader study](winter-leader.md) at `2e898ffe3`. The lead owns the visual decision. No PR yet.

[Start with the trunk join](../log/winter-point/00-join.webp) · [Low Ansley Park](../log/winter-point/ansley.webp) · [Low Morningside](../log/winter-point/morning.webp) · [High close](../log/winter-point/high.webp)

I recommend the middle column. The lower faces now extend from the same equator to the foot of the limbs. The original tip was at 0.382 and the mapped winter trunk ends at 0.18 in that coordinate system. Moving the tip to zero gives a small overlap. A sphere stores the same pole several times for its UV seams, so the change moves every copy. The walk's blunt trees keep their old geometry.

At 850 and 1200 m the narrow daylight gap is less apparent. The effect is subtle at 2000 m. The shape looks natural at 220 m with branches present, so I kept one shape at every distance. It leaves the existing limb switch alone. A 40% far trial darkened the whole crown and would add another visible change at 800 m. Keep 30%.

## Measurements

Ordinary City, clear sky, 4 January 2027 at 14:00 EST, speed 0.001, 1440 × 900 at DPR 1. Use `1128,-4347,-162,48` and `2800,-4400,0,48`, approaching from 640 m. Low drops its limbs beyond 800 m and brings them back below 680 m. The matched comparison changed only the pole positions in the same running scene. The final column sums front-facing triangle areas after projection and clipping to the viewport, allowing overlaps and ignoring depth occlusion. This estimates added fill as a fraction of the whole frame. It is not a GPU timing.

| View | Triangles both | Draws both | Programs both | Veil area before → after, px | Added frame area |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low Ansley 700 m | 2,106,243 | 88 | 82 | 104,447 → 110,500 | 0.47% |
| 850 m | 1,561,728 | 84 | 82 | 103,861 → 109,723 | 0.45% |
| 1200 m | 1,601,053 | 87 | 82 | 100,752 → 106,177 | 0.42% |
| 2000 m | 1,462,176 | 102 | 82 | 81,559 → 85,416 | 0.30% |
| Low Morningside 700 m | 790,212 | 41 | 82 | 71,005 → 75,887 | 0.38% |
| 850 m | 621,415 | 37 | 82 | 71,051 → 75,734 | 0.36% |
| 1200 m | 693,308 | 42 | 82 | 76,957 → 82,136 | 0.40% |
| 2000 m | 529,046 | 45 | 82 | 57,264 → 60,725 | 0.27% |
| High Ansley 220 m | 3,880,786 | 104 | 97 | 317,580 → 330,045 | 0.96% |

The summer preset submitted no bare veils in either version. Low remained at 563,750 triangles, 42 draws and 82 programs. High remained at 3,202,750 triangles, 89 draws and 97 programs. TypeScript and 233 tree tests passed. No new meshes, materials, textures or data. If approved, refresh the usual bakes and rebuild the client.
