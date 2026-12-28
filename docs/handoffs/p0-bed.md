# North Line ground clearance · 27 December 2026

[Low, before and after](../log/p0-bed/low-pair.png) · [High, before and after](../log/p0-bed/high-pair.png)

First independent change on `samsolomon/p0-station`, from 844a0014c. Codex owns the strip study. The lead handles review. Shipping keeps the switch off. Rebuild the candidate from the same v2 pair. No packet, track, program, draw or texture change.

| View | Low before | Low after | High before | High after |
| --- | --- | --- | --- | --- |
| Garson Drive, 2400 m | [Low](../log/p0-bed/low-before-2400.webp) | [Low](../log/p0-bed/low-after-2400.webp) | [High](../log/p0-bed/high-before-2400.webp) | [High](../log/p0-bed/high-after-2400.webp) |
| Old gap, 150 m | [Low](../log/p0-bed/low-before-150.webp) | [Low](../log/p0-bed/low-after-150.webp) | [High](../log/p0-bed/high-before-150.webp) | [High](../log/p0-bed/high-after-150.webp) |

8 January 2027 at 14:04 EST, 1440 × 900, clear weather, speed 0.001. Cameras `1920,-7244,32,64,2400` and `1879,-7175,32,60,150`. The pairs above enlarge identical 130 × 156 pixel crops fourfold. The close view uses the sharp surface and already looked continuous.

Run `node web/scripts/tiles/north-clearance.mjs "$CITY_STRIP_ROOT"` against the pinned v2 input (strip 48d55bd2). Both tiers use identical ground and ballast. The script clips the actual 500 indexed bed faces against the carved terrain on both leaves. Height difference is linear on each intersection, so checking all corners bounds the entire overlap. The test fails on the base. Of 18,758 sharp and 3,308 coarse overlap vertices, worst ground intrusion was 62.8 mm at the R16 rim and 2.279 m near the coarse fan at z −7283. The new minimum clearances are 130 and 137 mm respectively, rounded to the nearest millimetre.

Each crossed triangle now yields by the largest amount its chord bridges a grade dip, in addition to the previous 130 mm clearance. Incident leaves share the same 5 m edge samples. The host reads the carved rim, including the two lowered vertices at x 1425 and 1430. Both actual far meshes pass their edge check. With `CITY_STRIP_ROOT` set, 28 checks passed across north-way, rim, rail-area and route-interval. No timed tests or device run.

The separate ground pass took 0.10 builder hours including verification. Fresh ground bake, camera-test build, type check and all eight combined spring and December rows passed. Independent maxima were 102,495,060 bytes, 1,478,068 triangles and 220 draws on Low and 193,042,516 bytes, 2,410,750 triangles and 220 draws on High.
