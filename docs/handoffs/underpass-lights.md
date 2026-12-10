# Boulevard SE underpass lights

The underpass-lights worker owns this branch. The City coordinator owns integration after CI and the Studio budget checks.

May 2025 Street View shows small lights against the dark ceiling, including one over the separated footway. The northbound road survey shows the deep shadow at the mouth and the painted retaining walls beyond it. A full-night photo of nearby Krog Street shows illuminated wall patches under the same rail yard. No reliable full-night photo of the Boulevard crossing was found. The three positions, roughly 0.7 × 0.8 m fixture size, 0.61 m drop to the lens centres, warm output and wall spill are estimates. [May 2025 Street View](https://www.google.com/maps/@?api=1&map_action=pano&pano=V20_F9nUuCK2qxJrK3c8xg&heading=0&pitch=0&fov=85) · [Northbound approach and exit](https://www.bunkerblast.info/roadpics/ga14b.html) · [Krog Street at night](https://chaddavis.photography/graffiti-covers-the-pillars-of-the-krog-street-tunnel/)

The housings share the East S10 bridge geometry. The lenses, abutment wash and two pavement pools share King Memorial's existing additive night batch and follow its night factor. The pavement and footway pools follow the drawn terrain triangles and fade past the two mouths. East S10 contributes to the night batch only while its detailed terrain is mounted after dark. Run `pnpm data:grade` and `pnpm data:bake` before building the release bundle.

| Tier and camera | 22:00 before | 22:00 after | 14:00 after |
| --- | --- | --- | --- |
| High crossing | [Before](../log/underpass-lights/high-crossing-before.jpg) | [After](../log/underpass-lights/high-crossing-after.jpg) | [Day](../log/underpass-lights/high-crossing-day.jpg) |
| High street | [Before](../log/underpass-lights/high-street-before.jpg) | [After](../log/underpass-lights/high-street-after.jpg) | [Day](../log/underpass-lights/high-street-day.jpg) |
| Low crossing | [Before](../log/underpass-lights/low-crossing-before.jpg) | [After](../log/underpass-lights/low-crossing-after.jpg) | [Day](../log/underpass-lights/low-crossing-day.jpg) |
| Low street | [Before](../log/underpass-lights/low-street-before.jpg) | [After](../log/underpass-lights/low-street-after.jpg) | [Day](../log/underpass-lights/low-street-day.jpg) |

Stills use November 20, 2026 ET, `?view=city&east=1`, and crossing camera `1855,319,-71,65,250`. The before frames are from `136295264`, when the fixtures lit only the west abutment. Street stills use the same 42° lens and dev pose as the bridge handoff, `__setView(-20,88,48,1913,310)` with the orbit tilt limit temporarily raised to 90°.

## Paired production measurements for the initial fixtures

Both runs used fresh bakes in the same exclusive Studio window. The Low walk started on the full board, mounted East S1 through S3 in order, and finished with only S3 resident from the east strip.

| Measurement | Main with #942, `570723138` | Lights, `dac719f5c` |
| --- | ---: | ---: |
| High full-board draws at 22:00 | 478 | 478 |
| High full-board programs at 22:00 | 93 | 93 |
| Low east walk peak heap (MiB) | 350 | 350 |
| Low east walk heap after GC (MiB) | 325 | 325 |
| Low east walk peak geometry (MiB) | 174.6 | 174.6 |
