# 201 17th Street · 2026-12-09

Owner and integration contact: stale-skins worker. [PR #610](https://github.com/samsolomon/sim-atlanta/pull/610)

The measured skin revision `dd29f288b` rebases the Atlantic Station slab onto `3a5c552ae`, using the existing terrain landmark registration and batch. The original head is saved at `backup/201-seventeenth-03d6375a5`. High adds the column and floor detail, warm office panes and localized fixtures on the roof spine. Low keeps the lobby, canopies, slab and raised spine. The 2019 lidar puts the slab at 72.6 m and the spine at 77.1 m. Lobby and canopy dimensions and office lighting are illustrative. The December 2025 17th Street panorama shows the white colonnade and pale floor lines. The March 2025 corner view shows the glass and recessed base. [17th Street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79120,-84.39467&heading=0&pitch=30&fov=100) · [Corner](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79190,-84.39400&heading=220&pitch=22&fov=90)

The original PR had no night photo. A newly checked Southeast view, dated August 25, 2026, shows many warm offices and a bright roof structure. The photographer gives no exact time. Occupancy and the layout of the spine fixtures are illustrative. [Ryan Hildebrand’s night photograph](https://www.skydb.net/file/830320047/201-17th-street-atlanta/)

Local `pnpm test` passed all 434 web files, including the skin and footprint audit. Full `pnpm build` produced 253 share entries. Both checkout bakes succeeded after restaging the corridor, Sweet Auburn and square-board packs with this checkout's staging scripts. The affected landmark batch held at five day and night draws in both bakes.

The matched orbit is `cam=-284,-4187,330,62,420` at 11:30 and 23:30 EST on November 20, 2026. The day still shows the photograph’s curtain wall, floor lines and white colonnade. In the full-night still, discrete warm window bays and short rooftop fixtures are visible. The fixture placement represents the bright canopy in the photo. The photo gives neither the capture time nor a clear view of the lighting hardware. [Day comparison](../log/ui/201-seventeenth/revival-day.jpg) · [Full-night comparison](../log/ui/201-seventeenth/revival-night.jpg)

Standalone `scripts/perf-run.mjs` on production preview, against main `3a5c552ae`. Same staged inputs, twelve mounted areas per case, no East flag. Board triangle counts are sample medians.

| View | Draws, base → head | Programs, base → head | Triangles, base → head | Geometry MB, base → head |
|---|---:|---:|---:|---:|
| Low close, 11:30 | 73 → 73 | 81 → 81 | 1,603,230 → 1,603,156 (-74) | 147.4 → 147.4 |
| High night close, 23:30 | 113 → 113 | 98 → 98 | 3,557,783 → 3,558,279 (+496) | 221.9 → 221.9 |
| High default, 14:00 | 193 → 193 | 99 → 99 | 3,787,644 → 3,787,644 (+0) | 208.9 → 208.9 |
| High night default, 22:00 | 222 → 222 | 99 → 99 | 3,797,421 → 3,797,421 (+0) | 208.9 → 208.9 |
| High board, 14:00 | 431 → 431 | 94 → 94 | 6,612,625 → 6,612,865 (+240) | 208.6 → 208.6 |
| High night board, 22:00 | 482 → 482 | 94 → 94 | 7,013,467 → 7,013,963 (+496) | 208.6 → 208.6 |

Low geometry changed by +0.0 MB at the harness’s 0.1 MB resolution.

Deployment requires **data:bake + rebuild**, then deploy `web/dist`. The coordinator owns integration and the merge decision.
