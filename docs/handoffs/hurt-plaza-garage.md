# Hurt Plaza Garage · 2026-12-09

Owner is the stale-skins worker. The coordinator owns integration and merge. [PR #665](https://github.com/samsolomon/sim-atlanta/pull/665)

The measured model head is `3d89e88fe782e8de20d70a1ec59588666f00709d`, paired against main `9acfd0fea6076d7cad052502e5ed81b6d20dce4b`. The original head is saved at `backup/hurt-plaza-garage-a2bd317e3`. The Hurt Plaza Garage rejoins City's existing sliced downtown landmark batches after the Hurt Building. Low keeps the mass, east core and seven pale bands. High also draws the shopfronts, awning and ceiling fixtures. The 2019 lidar gives a deck height of 21.9 m and an east core of about 28.3 m above the 316.1 m ground ring. The opening depth, spandrel thickness, awning geometry and core plan are estimates.

The March 2025 Hurt Plaza panorama shows pale deck bands, dark garage bays, a red awning and white ceiling fixtures at the entrance. The 2019 Edgewood Avenue panorama shows how the bands turn the corner. No usable night photo exists for this site. The night lighting is illustrative and uses visible fixtures inside the bays. [Hurt Plaza, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.75440,-84.38800&heading=180&pitch=25&fov=100) · [Edgewood Avenue, July 2019](https://www.google.com/maps/@?api=1&map_action=pano&pano=CIHM0ogKEICAgICU4YfCMQ&heading=152&pitch=16&fov=100)

[City camera at 330 m](http://localhost:5311/?view=city&cam=351,-16,150,55,330&q=high&t=2026-11-20T11:30:00-05:00) · [Matched daylight](../log/ui/hurt-plaza-garage/revival-day.jpg) · [Matched full night](../log/ui/hurt-plaza-garage/revival-night.jpg)

Standalone `scripts/perf-run.mjs` on production preview, against main `9acfd0fea`. Same staged inputs, twelve mounted areas per case, no East flag. Board triangle counts are sample medians.

| View | Draws, base → head | Programs, base → head | Triangles, base → head | Geometry MB, base → head |
|---|---:|---:|---:|---:|
| Low close, 11:30 | 77 → 77 | 81 → 81 | 1,626,002 → 1,626,088 (+86) | 135.8 → 135.8 |
| High night close, 23:30 | 121 → 121 | 96 → 96 | 3,393,951 → 3,394,177 (+226) | 208.6 → 208.6 |
| High default, 14:00 | 193 → 193 | 99 → 99 | 3,787,644 → 3,787,870 (+226) | 208.9 → 208.9 |
| High night default, 22:00 | 222 → 222 | 99 → 99 | 3,797,421 → 3,797,647 (+226) | 208.9 → 208.9 |
| High board, 14:00 | 431 → 431 | 94 → 94 | 6,612,625 → 6,612,619 (-6) | 208.6 → 208.6 |
| High night board, 22:00 | 482 → 482 | 94 → 94 | 7,013,467 → 7,013,693 (+226) | 208.6 → 208.6 |

Low geometry changed by +0.0 MB at the harness’s 0.1 MB resolution.

The garage geometry and downtown batch-list tests passed locally. The paired current production previews completed their head and base bakes and builds.

- Grok (`3d89e88fe`) **MERGEABLE**. It confirmed the existing downtown batch and night wiring, lidar roof height and awning placement.
- Claude (`3d89e88fe`) reported no blocking or significant issue. It asked for current night and Low checks. The High full-night still shows discrete strips beneath the deck bands, and the Low daylight frame retains the seven bands without the High-only storefront detail.

Deployment requires **`pnpm data:bake` + rebuild**, then deploying `web/dist`. Once the branch checks are green, the next action belongs to the coordinator.
