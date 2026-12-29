# Traffic PR 7 · rail crossings · 29 December 2026

Refs #1309. Rail integration freezes the rail profiles below. GA 400 owns the driving surfaces, lanes and road packs. Use the lane table at `98d03d4b7` with road geometry from `2de7f0bfd`, unchanged at `cafa2cc26`. All five crossings use pack **M**. Levels are inferred NAVD88 metres. Subtract 323.8 for City y.

| Crossing | Rail owner | Pack | Lane tread | Rail bed | Lane × track intersections |
| --- | --- | --- | ---: | ---: | ---: |
| Red over GA 400 at Canterbury | Canterbury | M | 274.124–274.623 | 283.996–286.294 | 6 |
| NS over GA 400 | Gold and freight | M | 268.558–269.561 | 278.920 | 12 |
| Gold over GA 400 | Gold and freight | M | 269.064–270.309 | 283.958–285.574 | 12 |
| Peachtree Road over Red | Red integration | M | 302.869–303.095 | 292.128–292.257 | 14 |
| Lenox Road over Red | Red integration | M | 292.710–292.950 | 284.706–285.341 | 26 |

**Verified SHA-256**

- M · `mainline.json.gz` · `12ec94bd1b31053f20e6b30c3c0ba565e320da21e7bab53c09068b708101d3a8`
- I-85 · `i85.json.gz` · `5884c4387b113959063365b0603a198e942054c7cf8eec4fbeabf6bde465bd42`
- `lane-table.json` · `779078cd3360236ba1a2e8420304328e8d30192d61c948c94a0a80279f006983`

Intersections use the 349 lane polylines against both signed Red, Gold and NS axes and the shared mains from R16. Sample each lane’s own third coordinate by interpolation along its segment. The ranges describe crossing points, not bridge clearances. No I-85 or ramp lane intersects these axes in this table. Bynum has no traffic lane here. On Low the I-85 mask supplies ground levels where only paint exists. If either pack changes, regenerate the lane table and repeat the comparison before using the new pair.
