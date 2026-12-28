# Winter crowns at 40% · 27 December 2026

Refs #1332. Codex prepared `samsolomon/winter-point` with the phased veil at `51c7f988d`. The lead owns review and publication. Refresh the bakes and rebuild the client. There is no new asset or data dependency.

[Start at 850 and 700 m on Low](../log/winter-point/00-join.webp) · [High at 220 m and Low at night](../log/winter-point/01-close-night.webp)

The lower tip now meets the foot of the limbs at zero. The mapped winter trunk reaches 0.18 in those coordinates. Every copy of the pole moves together. The generic veil stays at 40% opacity on both sides of the Low limb switch. The Kendeda walk retains its original shape and 56% opacity.

The crown looks denser over pale roofs up close, but the branches still read clearly. At 850 m the trunk meets a clearer lower edge. At night the difference is subtle. The existing change in visible limbs remains.

## Checks

These matched native crops use ordinary City at 1440 × 900, DPR 1, clear, speed 0.001, 4 January 2027 at 14:00 or 22:00 EST. Use `1128,-4347,-162,48` and the orbit in the caption. Approach from 640 m. For the left column restore the main `844a0014c` pole at 0.382 and opacity 0.30 in the same session. Both sheets were opened full size.

| Ansley view | Triangles both | Draws both | Programs both | Veil pixels before → after | Added frame area |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low 850 m | 1,561,728 | 84 | 82 | 103,861 → 109,723 | 0.45% |
| Low 700 m | 2,106,243 | 88 | 82 | 104,447 → 110,500 | 0.47% |
| High 220 m | 3,880,786 | 104 | 97 | 317,580 → 330,045 | 0.96% |
| Low 1200 m night | 1,623,629 | 91 | 82 | 100,752 → 106,177 | 0.42% |

Projected fill sums the clipped front-facing areas of submitted generic veils before depth rejection, counting overlaps. The lower tip adds area. Opacity alone changes no coverage. This is a fill estimate, not a frame time. TypeScript and all 404 tree tests passed.

## Leaf drop and leaf-out

[Compare the three versions](../log/winter-point/02-shoulder.webp) in Ansley Park at 220 m and 850 m on both tiers and at the East Portal. The first two columns in each tier restore the original 30% rounded bottom and the 40% point on the same loaded scene. The last uses the updated code. November 12 and 19, 2026 and April 5 and 13, 2027 are at 2 pm local. The vignette uses November 19.

The pointed veil made a small existing patch of grey wider under green leaves in April at 220 m. The limbs still enter below 97% leaf share. The veil now comes in tree by tree below 60–75%, using the existing shared matrix and separate instance counts. Each veil stays at 40% when drawn. Waiting until 25–50% made some trees change width or height by 18.8% in a day, above the 15% limit. Both tiers pass at the earlier transition. A bare January tree follows exactly the same path as before this adjustment. The walk keeps its 35% threshold.

## Low row proofs

The veil still has twelve faces. Fewer veils draw while the leaves and branches overlap, which lowers the peak triangle counts. The S1 and R16 bakes each checked days 0 through 366, three canopy modes and two far forms. R16 included both validation passes.

| Low row | Previous triangles | New triangles | Bytes | Draws |
| --- | ---: | ---: | ---: | ---: |
| Free S1 | 335,823 | 331,095 | 14,467,502 | 29 |
| Packed R16 | 823,525 | 816,169 | 51,914,768 | 102 |

Bytes and draws are unchanged. Refresh both manifests with `pnpm data:bake` before building the strip candidate. Stale or missing measurements still select the conservative tickets.
