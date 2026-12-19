# North Avenue trail bridges (#1145)

Codex owns `samsolomon/ponce-footbridges`. The two decks in the report cross North Avenue immediately south of 725 Ponce. The west deck carries the through trail and the east deck carries the Kroger-side branch. Both are tagged `highway=cycleway`, `bridge=yes`, `layer=1`. The west span is 29.9 m and the east span is 26.6 m in plan. [Aerial](https://www.google.com/maps/@33.77113,-84.36388,95m/data=!3m1!1e3) · [Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.771135,-84.36422&heading=88&pitch=7)

| OSM way | Mapped north end, City x/z | Mapped south end, City x/z | North landing | South landing |
| --- | --- | --- | --- | --- |
| [83294497](https://www.openstreetmap.org/way/83294497) | 2552.67, −1930.18 | 2562.62, −1902.00 | 2554.40, −1942.57 | 2571.46, −1893.32 |
| [741961708](https://www.openstreetmap.org/way/741961708) | 2570.62, −1928.63 | 2576.97, −1902.80 | 2564.96, −1940.62 | 2578.39, −1896.97 |

The north profiles share their elevation and direction at z = −1930 across S6 and S7. The local `northAvenueLanding` function fits four estimated toes to the drawn banks using the road kit. #1139's fold takes sidewalk ways and leaves both cycleways separate. The #1143(c) worker owns the shared deck-to-receiver continuity check.

Staging needs `pnpm data:bake` and a web rebuild. Review camera `2567,-1918,95,53,150` at 14:00 and 22:00 on December 14.

The two-row software audit used the staged terrain at both tiers. At 0.25 m sampling, North Avenue went from three penetrating path samples on S7 to zero on both rows. Structural mesh counts rose by 632 High triangles and 625 Low triangles across S6 and S7. In this offline check, S7's summed open edge rose from 0 m to 2 m with zero open sites and zero step length. The full-board audits and locked browser measurements are tracked separately.
