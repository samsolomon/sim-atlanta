# Buckhead and Lenox station light

Refs #1309. Rail owner. Visitor strip off. Separate follow-up to the mechanically restacked station mount.

## Opening list

- Enable Gold and NS freight together. On Low, verify the protected ribbon beneath the Gold straddle bents on the same pin before enabling the visitor strip. A station or Gold-only capture does not clear that gate.
- Inspect both stations at night on both tiers, on the final street and terrain sheets, with the train and Follow returns. Keep the Lenox platform underground. Its visible lights belong to the street entrances and plaza.

## Night response

The existing lamp stream carries soft pools, glazed halls and brighter fixtures. Increase only the stored night gain, preserving dark gaps between lamps. At full night the original 1.6 peak on the Lenox paving becomes 7.744. Buckhead's 2.1 peak becomes 10.059. Values of 40 and above stay fixed, including the lamp heads. This is an illustrative lighting choice. It changes no service data or train confidence.

No added triangles, vertices, draws, programs, textures or buffer bytes. The same gain reaches the resident way and the separate close mesh. Both multiply by the current night level. There is no extra daytime light.

## City checks

The [Low](../log/opening-station-light/low.jpg) and [High](../log/opening-station-light/high.jpg) sheets compare 22:00 at 400 m for Buckhead, 430 m for Lenox and 1,040 m for both. The far form stays visible as the detailed station detaches. [Entrances](../log/opening-station-light/doors.jpg) show both tiers at 14:00 and 22:00 at 2094,−10679,155,67,210 and 3036,−10159,148,67,205. At 2207,−10436 on Low the target admitted a neighbouring terrain row and retained the far station. Use the north hall camera for the detailed entrance.

The camera control used 9972984e, 29 December 2026, with stale downtown street bake warnings. It does not include the final freight and road pair. All 135 focused checks passed, including the packed costs, lighting, weather and index swaps. Type checking passed and the visitor scan found zero leaks in 46 outputs. Rebuild transport and app before release.

The cost tests check station buffers directly. The first Low Buckhead night capture reported 10,868 more whole-scene bytes than its control at the same 852,901 triangles and 108 draws. The station allocation is unchanged. Do not infer a whole-scene peak from these stills.
