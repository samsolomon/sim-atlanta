# North Avenue trail bridges (#1145)

Codex owns `samsolomon/ponce-footbridges`. The two decks in the report cross North Avenue immediately south of 725 Ponce. The west deck carries the through trail and the east deck carries the Kroger-side branch. Both are tagged `highway=cycleway`, `bridge=yes`, `layer=1`. The west span is 29.9 m and the east span is 26.6 m in plan. [Aerial](https://www.google.com/maps/@33.77113,-84.36388,95m/data=!3m1!1e3) · [Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.771135,-84.36422&heading=88&pitch=7)

| OSM way | Mapped north end, City x/z | Mapped south end, City x/z | North landing | South landing |
| --- | --- | --- | --- | --- |
| [83294497](https://www.openstreetmap.org/way/83294497) | 2552.67, −1930.18 | 2562.62, −1902.00 | 2554.40, −1942.57 | 2571.46, −1893.32 |
| [741961708](https://www.openstreetmap.org/way/741961708) | 2570.62, −1928.63 | 2576.97, −1902.80 | 2564.96, −1940.62 | 2578.39, −1896.97 |

The north profiles share their elevation and direction at z = −1930 across S6 and S7. The local `northAvenueLanding` function fits four estimated toes to the drawn banks using the road kit. #1139's fold takes sidewalk ways and leaves both cycleways separate. The #1143(c) worker owns the shared deck-to-receiver continuity check.

Staging needs `pnpm data:bake` and a web rebuild. Review camera `2567,-1918,95,53,150` at 14:00 and 22:00 on December 14.

The two-row software audit used the staged terrain at both tiers. At 0.25 m sampling, North Avenue went from three penetrating path samples on S7 to zero on both rows. Structural mesh counts rose by 632 High triangles and 625 Low triangles across S6 and S7. In this offline check, S7's summed open edge rose from 0 m to 2 m with zero open sites and zero step length. The full-board audits and locked browser measurements are tracked separately.

## R71 rebase

The Studio lead owns integration of [PR #1154](https://github.com/samsolomon/sim-atlanta/pull/1154). The first rebase onto R70 kept both build-log histories, and the final rebase onto main (`cd37e4e0d`) applied cleanly. The web changes retain the approved patch ID. All 13 Eastside Trail tests pass. Sampling the actual bridge and landing triangles at both tiers put the westernmost point 3.257 m west of the through-trail centreline, about 1.24 m short of the 4.5 m rail-strip boundary.

At the published High camera, all 88,200 pixels in the bridge crop matched the approved head in daylight and at night with post-processing disabled. The differences in the full frame were confined to the toolbar. The committed comparisons still show the approved bridge artwork. [Daylight](../log/2026-12-19-north-avenue-bridges-day.jpg) · [Night](../log/2026-12-19-north-avenue-bridges-night.jpg)

The R71 gate results and CI status are recorded on the pull request. Merge and release staging are with the Studio lead.
