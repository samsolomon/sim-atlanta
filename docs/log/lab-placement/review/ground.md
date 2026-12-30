# Ground contact on the opening build

These findings predate the Lab. I compared the [enabled audit](../ground.json) with [a03a1a813 without placement](ground/ground-off.json). Same 0.5 m solver, 3 cm threshold, all 13 boards on both tiers, same R16 target to finish loading. Low needed a retry to load Buckhead before the solver ran. The comparison checks each ground sublayer and board, including sample counts, penetration bins, coplanar counts, sites and exact worst hit. It excludes building meshes and timings.

## Closest normal orbit

[Exact site coordinates, layer paths and depths](ground/sites.json) · [Camera strings, eye, target and ray intersections](ground/ground.jsonl)

The off build uses City’s normal board and orbit clamp. Each link is a 1440 × 900 still on 20 November 2026 at 14:00 Atlanta time. Append `,0,20,150` or `,115,50,150` to x,z for the two bearings and tilts, both at minimum orbit. The camera held each target for 65 frames. The centre ray is supporting evidence only, as it skips instanced meshes and cannot account for texture alpha or all drawn layers. The observations cover the listed worst cells and angles, not every one of the sampled points.

| Layer and board | x, z (m) | Depth (cm) | Low | High |
|---|---|---:|---|---|
| streets:asphalt · north-corner | `1157.632374,-699.973076` | 223.78 | [20°](ground/street-low-20.webp) · [50°](ground/street-low-50.webp) | [20°](ground/street-high-20.webp) · [50°](ground/street-high-50.webp) |
| bridge approaches · downtown | `687.442839,634.977849` | 15.88 | [20°](ground/bridge-low-20.webp) · [50°](ground/bridge-low-50.webp) | [20°](ground/bridge-high-20.webp) · [50°](ground/bridge-high-50.webp) |
| landscape primitives:mulch · brookwood-south | `1529.264330,-4899.972242` | 134.84 | [20°](ground/mulch-low-20.webp) · [50°](ground/mulch-low-50.webp) | [20°](ground/mulch-high-20.webp) · [50°](ground/mulch-high-50.webp) |
| landscape primitives · brookwood-south | `1135.123352,-4610.138284` | 21.68 | [20°](ground/land-low-20.webp) · [50°](ground/land-low-50.webp) | [20°](ground/land-high-20.webp) · [50°](ground/land-high-50.webp) |
| rail ballast · downtown | `-560.310399,-775.008079` | 14.84 | [20°](ground/ballast-low-20.webp) · [50°](ground/ballast-low-50.webp) | [20°](ground/ballast-high-20.webp) · [50°](ground/ballast-high-50.webp) |
| rail ballast · king | `1585.040206,414.963486` | 4.80 | [20°](ground/king-low-20.webp) · [50°](ground/king-low-50.webp) | [20°](ground/king-high-20.webp) · [50°](ground/king-high-50.webp) |
| ground cover · midtown-upper | `595.927358,-4010.918357` | 3.08 | [20°](ground/cover-low-20.webp) · [50°](ground/cover-low-50.webp) | [20°](ground/cover-high-20.webp) · [50°](ground/cover-high-50.webp) |
| curated landscape · downtown | `-856.497912,-1043.502088` | 21.88 | [20°](ground/curated-low-20.webp) · [50°](ground/curated-low-50.webp) | [20°](ground/curated-high-20.webp) · [50°](ground/curated-high-50.webp) |

## Findings and proposed owners

**All 111 High and 92 Low board and layer records matched exactly.** That includes 72,969 High and 59,009 Low penetrating samples. The counts are mesh samples, not numbers of visible defects. The depths in the table are for the triggering tier. Neither the audit nor these host-board views test the footings of streamed towers.

- **North corner, both tiers, visible.** At the z = −700 join the ground covers the surveyed asphalt. The hard deck, kerb and centre stripe terminate in a jagged point against the road painted on the terrain. At 20° the ray reaches the ground at 150 m and a road face at 152.06 m. Ask the Connector deck and terrain owner to check grading across the board edge first.
- **Downtown approach, both tiers, minor edge visible.** The approach runs into the bank beside the crossing road. A thin edge remains at the shoulder, but the road paint continues and I see no open hole. The approach shares the board material and sits behind the terrain by 0.18 m along the 20° ray. Ask the Connector owner to check the transition in `terrain/bridge-approaches.ts`.
- **Brookwood South, no clear planting defect.** High mulch meets the board edge at z = −4900 beside the house. There is a visible change of ground paint across the street, but I cannot attribute it to the buried mulch. The 22 cm Low yard point is under planting beside the drive. Soft planting intersects the bank by design in some yards. Ask the landscape owner to check the mulch footprint and the terrain owner to check paint continuity separately.
- **Freight ballast, Low only, visible.** Downtown has 47 samples and a pronounced green triangle between the sleepers. King has 15 and a much smaller sliver visible at 20°. The guideway obscures King at 50°. Both are covered on High. Low skips triangle draping in `terrain/model.ts` and the bed crosses the drawn ground between sample points. Propose the freight track owner with terrain support.
- **High Museum, Low only, no distinct gap seen.** Two lawn samples just clear the audit threshold. The ground wins the centre ray by about 3 cm and the oblique view is through planting. The museum landscape owner can check the Low lawn edge if needed.
- **Downtown curated terrace, Low only, visible.** This separate landscape layer also rounds to 22 cm, with 36 samples. Small pale square patches interrupt the green terrace behind the retaining wall. Low terrain protrudes through the planting surface, while High covers it. Ask the curated landscape owner to check the terrace in `city/fixtures/curated-landscape.json`.
