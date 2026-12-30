# Traffic PR 7 · rail crossings · 29 December 2026

Refs #1309. Rail and road owners confirmed the same pack pair. GA 400 owns the driving surfaces, lanes and road packs. Use the lane table at `98d03d4b7` with road geometry from `2de7f0bfd`, unchanged at `cafa2cc26`. All five crossings use pack **M**. Levels are inferred NAVD88 metres. Subtract 323.8 for City y.

| Crossing | Rail owner | Pack | Lane tread | Rail bed | Lane × track intersections |
| --- | --- | --- | ---: | ---: | ---: |
| X34 · Red over GA 400 at Canterbury | Canterbury | M | 274.124–274.623 | 283.996–286.294 | 6 |
| X34a · NS over GA 400 | Gold and freight | M | 268.558–269.561 | 278.920 | 12 |
| X35 · Gold over GA 400 | Gold and freight | M | 269.064–270.309 | 283.958–285.574 | 12 |
| X36 · Peachtree Road over Red | Red integration | M | 302.869–303.095 | 292.128–292.257 | 14 |
| X39 · Lenox Road over Red | Red integration | M | 292.710–292.950 | 284.706–285.341 | 26 |

**Road list supplement.** X34, X35, X36 and X39 match the road table to its 0.01 m precision, including the minimum gaps. X34a adds the NS bridge at (2814, −9829), spanning lane intersections from z −9804 to −9853. City y is −44.88 for ballast and −44.68 for railhead over lanes at −55.24 to −54.24. The least ballast-to-tread gap is 9.36 m before subtracting the deck. NS ways 38985794 and 197137408 cross mainline ways 197122543 and 40010290. The passenger readings use bed levels too. Add 0.07 m for passenger railheads.

**Verified SHA-256**

- NS · `buckhead-ns-route.json` · `09de6d3560ba6acfef235534d6e0ffbdf6ff5c7b789b599d0123f9022d73fb11`
- Passenger · `buckhead-track.json` · `bbcd4f4b2d9f5d8ecccef08aa0745fa20ff0284f8b03e2f1a53661e0f2c177fe`
- M · `mainline.json.gz` · `12ec94bd1b31053f20e6b30c3c0ba565e320da21e7bab53c09068b708101d3a8`
- I-85 · `i85.json.gz` · `5884c4387b113959063365b0603a198e942054c7cf8eec4fbeabf6bde465bd42`
- `lane-table.json` · `779078cd3360236ba1a2e8420304328e8d30192d61c948c94a0a80279f006983`

Intersections use the 349 lane polylines against both signed Red, Gold and NS axes and the shared mains from R16. Sample each lane’s own third coordinate by interpolation along its segment. The ranges describe crossing points, not bridge clearances. No I-85 or ramp lane intersects these axes in this table. Bynum has no traffic lane here. On Low the I-85 mask supplies ground levels where only paint exists. If either pack changes, regenerate the lane table and repeat the comparison before using the new pair.
