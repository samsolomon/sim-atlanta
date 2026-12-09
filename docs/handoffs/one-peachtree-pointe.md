# One Peachtree Pointe · 2026-12-09

Owner is the stale-skins worker. The coordinator owns integration and merge. [PR #612](https://github.com/samsolomon/sim-atlanta/pull/612)

The measured model head is `55eb70f103f6d7e78eb220d080a538183f50106a`, paired against main `ebbb6cdf1db74f30eb67f3178b79ca03d7a00482`. The original head is saved at `backup/one-peachtree-pointe-cf40231b2`. The phase-one office building at 1545 Peachtree Street sits in front of Two Peachtree Pointe. Its cream precast block and blue glass drum carry through to Low. High adds the window bays, pilasters, drum bands and open crown. The drum wall continues above the block roof on both tiers. The 2019 lidar puts the block roof at 28.2 m, the drum at 32.2 m and the crown at about 34.1 m above grade. The crown profile, storefront spacing and room occupancy are estimates.

The daylight comparison shows the precast bays and blue drum below the open crown. At full night the lobby lights are separated by mullions and the occupied office panes read individually. The crown stays unlit. No usable night photo exists for this site. The published listing image was inaccessible, so lighting and occupancy are illustrative. [SKYDB, both buildings](https://www.skydb.net/file/772809535/) · [East-side Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79743,-84.38785&heading=275&pitch=20&fov=90) · [Midtown Alliance address](https://www.midtownatl.com/view/one-peachtree-pointe)

[City camera at 320 m](http://localhost:5311/?view=city&cam=315,-4840,0,62,320&q=high&t=2026-11-20T11:30:00-05:00) · [Matched daylight](../log/ui/one-peachtree-pointe/revival-day.jpg) · [Matched full night](../log/ui/one-peachtree-pointe/revival-night.jpg)

Standalone `scripts/perf-run.mjs` on production preview, against main `ebbb6cdf1`. Same staged inputs, twelve mounted areas per case, no East flag. Board triangle counts are sample medians.

| View | Draws, base → head | Programs, base → head | Triangles, base → head | Geometry MB, base → head |
|---|---:|---:|---:|---:|
| Low close, 11:30 | 71 → 71 | 81 → 81 | 1,471,169 → 1,470,911 (-258) | 159.9 → 159.9 |
| High night close, 23:30 | 104 → 104 | 97 → 97 | 3,129,529 → 3,130,235 (+706) | 243.6 → 243.6 |
| High default, 14:00 | 193 → 193 | 99 → 99 | 3,787,644 → 3,787,644 (+0) | 208.9 → 208.9 |
| High night default, 22:00 | 222 → 222 | 99 → 99 | 3,797,421 → 3,797,421 (+0) | 208.9 → 208.9 |
| High board, 14:00 | 431 → 431 | 94 → 94 | 6,612,625 → 6,612,605 (-20) | 208.6 → 208.6 |
| High night board, 22:00 | 482 → 482 | 94 → 94 | 7,013,467 → 7,014,173 (+706) | 208.6 → 208.6 |

Low geometry changed by +0.0 MB at the harness’s 0.1 MB resolution.

The earlier local full test run passed 434 web files plus pipeline and Worker tests. The earlier full build produced 253 share images. The glass drum regression passed on both tiers, and the paired current production previews completed their head and base bakes and builds.

- Grok (`5175d30de`) **MERGEABLE**. Occupied storefront panes stay in the existing lights mesh. The follow-up cleared the earlier crown concern.
- Claude (`d3819cb66`) confirmed the 4 m drum gap repair. Claude (`55eb70f10`) found no correctness issue and asked for a visual check of the plain glass above the roof and crown clearance. The day still shows the closed drum wall and a visible gap to the adjoining tower.

Deployment requires **`pnpm data:bake` + rebuild**, then deploying `web/dist`. Once the branch checks are green, the next action belongs to the coordinator.
