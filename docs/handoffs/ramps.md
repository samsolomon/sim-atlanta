# Connector and I-20 ramp landings

The ramps worktree owns this change. The daylight landing stills use main at `591b012e3`. The current-main opener and render counts use `b64e66523`. CI and the exception decision belong to the PR.

[Summerhill High](../log/ui/road-kit/ramp-landings/sam-high.jpg) · [Summerhill Low](../log/ui/road-kit/ramp-landings/sam-low.jpg) · [Centennial opener difference](../log/ui/road-kit/ramp-landings/opener-diff.jpg)

[Sam's reconstructed camera](https://atlanta.solomon.io/?view=city&q=high&cam=156,1084,61,71,319&weather=overcast&speed=0&t=2026-12-09T11:18:00-05:00) looks northeast over Summerhill. The upper cap on 68667797 stood at the south-band seam, where its own way resumed at grade. The lower cap on 181273020 had already crossed the seam and stood at the node it shares with 291953742. The third visible cap is 38964506 where it hands off to 38964489.

The survey builds the motorway tread sections on the staged Connector and I-20 boards. It flags a terminal cross-section with more than 0.5 m of unsupported height and an aligned mapped receiving road at grade. It uses the greatest drop across the rendered width, which can occur out on the shoulder. It found 18 ends on 16 ways. The same survey samples the rebuilt treads every 0.5 m on High and Low. All 18 have a landing and the tread sample found zero missing intervals and zero ground penetration at millimetre precision. The solver gets the entry grade from up to 3 m of the existing profile and the exit grade from up to 5 m of ground on either side of the toe. It matches both heights and grades at those points. The largest sampled grade is 5.91%.

Connected deck joints carry the roadway to the next span. That includes 38974028 and 38974034 across x = 1000, 38970413 across z = −520, 484857197 onto the surveyed Brookwood carrier, and 38964506, 39160316, 39160317 and 39160881 across z = 1100. The 181273020 seam is continuous and its open end lies farther south. The MLK approach receives 755543583 and 1278959969, and Fulton Street receives 316454390. The Capitol Gateway mouths continue under their lid. Exposed board edges beyond the mapped scene are outside the landing count.

The two Summerhill receivers rise sharply beneath the old deck end. Their 7.01 m and 6.43 m unsupported edges close in 16 m and 17 m because the bank comes up to the roadway. The largest run is 104 m at 38964560, crossing onto 963899627 before the grade can tie in.

| OSM way | End in City metres | Drop before | Run | Steepest grade after, High / Low | Camera |
| --- | --- | ---: | ---: | ---: | --- |
| [68667797](https://www.openstreetmap.org/way/68667797) | 192.82, 1100 | 7.01 m | 16 m | 3.01% / 3.01% | [View](https://atlanta.solomon.io/?view=city&cam=193,1100,-56,58,170) |
| [181273020](https://www.openstreetmap.org/way/181273020) | 133.75, 1123.55 | 6.43 m | 17 m | 4.51% / 4.51% | [View](https://atlanta.solomon.io/?view=city&cam=134,1124,11,58,170) |
| [1450888998](https://www.openstreetmap.org/way/1450888998) | 1117.58, 99.41 | 4.01 m | 23 m | 5.00% / 5.00% | [View](https://atlanta.solomon.io/?view=city&cam=1118,99,-159,58,170) |
| [38964506](https://www.openstreetmap.org/way/38964506) | 122.37, 1113.73 | 3.50 m | 42 m | 5.46% / 5.46% | [View](https://atlanta.solomon.io/?view=city&cam=122,1114,-93,58,170) |
| [39160306](https://www.openstreetmap.org/way/39160306) | -293.23, 931.88 | 1.60 m | 8 m | 4.45% / 4.45% | [View](https://atlanta.solomon.io/?view=city&cam=-293,932,87,58,170) |
| [38964644](https://www.openstreetmap.org/way/38964644) | -292.69, 950.4 | 1.53 m | 10 m | 5.28% / 5.28% | [View](https://atlanta.solomon.io/?view=city&cam=-293,950,88,58,170) |
| [38945238](https://www.openstreetmap.org/way/38945238) | 1151.66, 76.59 | 1.02 m | 8 m | 2.38% / 2.03% | [View](https://atlanta.solomon.io/?view=city&cam=1152,77,24,58,170) |
| [38945238](https://www.openstreetmap.org/way/38945238) | 1134.93, 112.58 | 1.01 m | 8 m | 2.33% / 3.18% | [View](https://atlanta.solomon.io/?view=city&cam=1135,113,-153,58,170) |
| [316454379](https://www.openstreetmap.org/way/316454379) | 1074.35, 207.23 | 0.87 m | 8 m | 2.93% / 2.89% | [View](https://atlanta.solomon.io/?view=city&cam=1074,207,39,58,170) |
| [39160881](https://www.openstreetmap.org/way/39160881) | -79.22, 1114.64 | 0.86 m | 23 m | 5.38% / 5.38% | [View](https://atlanta.solomon.io/?view=city&cam=-79,1115,-28,58,170) |
| [337901392](https://www.openstreetmap.org/way/337901392) | 1183.67, 83.72 | 0.72 m | 8 m | 4.10% / 4.10% | [View](https://atlanta.solomon.io/?view=city&cam=1184,84,23,58,170) |
| [337901392](https://www.openstreetmap.org/way/337901392) | 1149.5, 154.09 | 0.66 m | 8 m | 4.60% / 4.60% | [View](https://atlanta.solomon.io/?view=city&cam=1150,154,-150,58,170) |
| [1416661101](https://www.openstreetmap.org/way/1416661101) | 1204.86, -465.73 | 0.66 m | 12 m | 5.26% / 5.26% | [View](https://atlanta.solomon.io/?view=city&cam=1205,-466,170,58,170) |
| [316454389](https://www.openstreetmap.org/way/316454389) | -297.96, 917.31 | 0.62 m | 8 m | 3.68% / 3.53% | [View](https://atlanta.solomon.io/?view=city&cam=-298,917,81,58,170) |
| [1414820398](https://www.openstreetmap.org/way/1414820398) | 1169.67, -461.07 | 0.60 m | 8 m | 5.23% / 5.23% | [View](https://atlanta.solomon.io/?view=city&cam=1170,-461,163,58,170) |
| [337901402](https://www.openstreetmap.org/way/337901402) | 1079.54, 251.39 | 0.59 m | 8 m | 2.95% / 2.42% | [View](https://atlanta.solomon.io/?view=city&cam=1080,251,43,58,170) |
| [38964560](https://www.openstreetmap.org/way/38964560) | -437.41, 876.28 | 0.54 m | 104 m | 5.91% / 5.91% | [View](https://atlanta.solomon.io/?view=city&cam=-437,876,89,58,170) |
| [39169032](https://www.openstreetmap.org/way/39169032) | 1212.83, -475.8 | 0.52 m | 8 m | 5.33% / 4.84% | [View](https://atlanta.solomon.io/?view=city&cam=1213,-476,170,58,170) |

Rerun the survey and the rendered checks with staged City data:

```sh
RAMP_SURVEY=1 VERIFY_RAMP_LANDINGS=1 pnpm --filter web exec vitest run src/terrain/ramp-landings-audit.test.ts
```

Set `WRITE_RAMP_LANDINGS=1` to regenerate the checked-in station data. `RAMP_REPORT_PATH` saves the numeric report.

Road lint passed at 235 m of South Band bridge lip on both tiers. The two cells beside I-20 way 39160306 straddle its graded join. Probing the actual edge separates the grade from a vertical lip, and the regression test covers both outcomes.

Deploy with `pnpm data:bake` followed by `pnpm deploy`, which rebuilds `web/dist` and publishes the Worker assets. The existing sources and staged City data supply the geometry.
