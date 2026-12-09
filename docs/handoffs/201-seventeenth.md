# 201 17th Street · 2026-12-09

Owner and integration contact: stale-skins worker. [PR #610](https://github.com/samsolomon/sim-atlanta/pull/610)

The measured skin revision `7f7b5c411` rebases the Atlantic Station slab onto `24cb4bb93`, using the existing terrain landmark registration and batch. The original head is saved at `backup/201-seventeenth-03d6375a5`. High adds the column and floor detail and sparse office lights. Low keeps the lobby, canopies, slab and raised spine. The 2019 lidar puts the slab at 72.6 m and the spine at 77.1 m. Lobby and canopy dimensions and office lighting are illustrative. The December 2025 17th Street panorama shows the white colonnade and pale floor lines. The March 2025 corner view shows the glass and recessed base. [17th Street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79120,-84.39467&heading=0&pitch=30&fov=100) · [Corner](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79190,-84.39400&heading=220&pitch=22&fov=90)

The original PR had no night photo. A newly checked Southeast view, dated August 25, 2026, shows many warm offices and a bright roof structure. The photographer gives no exact time. The rebase retains the original 23:30 lighting estimate and simplified spine, so the light count and rooftop treatment are illustrative. [Ryan Hildebrand’s night photograph](https://www.skydb.net/file/830320047/201-17th-street-atlanta/)

Local `pnpm test` passed all 434 web files, including the skin and footprint audit. Full `pnpm build` produced 253 share entries. Both checkout bakes succeeded after restaging the corridor, Sweet Auburn and square-board packs with this checkout's staging scripts. The affected landmark batch held at five day and night draws in both bakes.

The matched orbit is `cam=-284,-4187,330,62,420` at 11:30 and 23:30 EST on November 20, 2026. The day still shows the photograph’s curtain wall, floor lines and white colonnade. At night individual warm windows are the visible sources. The late-night estimate shows fewer lit offices than the reference and the model’s simplified roof has no lit canopy. The photo does not establish the roof light source or the time of capture. [Day comparison](../log/ui/201-seventeenth/revival-day.jpg) · [Full-night comparison](../log/ui/201-seventeenth/revival-night.jpg)

Standalone `scripts/perf-run.mjs` on production preview, against main `700194fc8`. Same staged inputs, twelve mounted areas per case, no East flag. Board triangle counts are sample medians.

| View | Draws, base → head | Programs, base → head | Triangles, base → head | Geometry MB, base → head |
|---|---:|---:|---:|---:|
| Low close, 11:30 | 73 → 73 | 81 → 81 | 1,603,230 → 1,603,156 (-74) | 147.4 → 147.4 |
| High night close, 23:30 | 113 → 113 | 98 → 98 | 3,557,979 → 3,558,337 (+358) | 221.8 → 221.8 |
| High default, 14:00 | 193 → 193 | 99 → 99 | 3,787,708 → 3,787,708 (+0) | 208.8 → 208.8 |
| High night default, 22:00 | 222 → 222 | 99 → 99 | 3,797,485 → 3,797,485 (+0) | 208.8 → 208.8 |
| High board, 14:00 | 431 → 431 | 94 → 94 | 6,612,193 → 6,612,311 (+118) | 208.6 → 208.6 |
| High night board, 22:00 | 482 → 482 | 94 → 94 | 7,013,035 → 7,013,393 (+358) | 208.6 → 208.6 |

Low geometry changed by +0.0 MB at the harness’s 0.1 MB resolution.

Deployment requires **data:bake + rebuild**, then deploy `web/dist`. The coordinator owns integration and the merge decision.
