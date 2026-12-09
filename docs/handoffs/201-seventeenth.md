# 201 17th Street · 2026-12-08

Owner and integration contact: stale-skins worker. [PR #610](https://github.com/samsolomon/sim-atlanta/pull/610)

The model head `429085707` rebases the Atlantic Station slab onto `62c9e660fc`, using the existing terrain landmark registration and batch. The original head is saved at `backup/201-seventeenth-03d6375a5`. High adds the column and floor detail and sparse office lights. Low keeps the lobby, canopies, slab and raised spine. The 2019 lidar puts the slab at 72.6 m and the spine at 77.1 m. Lobby and canopy dimensions and office lighting are illustrative. The December 2025 17th Street panorama shows the white colonnade and pale floor lines. The March 2025 corner view shows the glass and recessed base. [17th Street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79120,-84.39467&heading=0&pitch=30&fov=100) · [Corner](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79190,-84.39400&heading=220&pitch=22&fov=90)

The original PR had no night photo. A newly checked Southeast view, dated August 25, 2026, shows many warm offices and a bright roof structure. The photographer gives no exact time. The rebase retains the original 23:30 lighting estimate and simplified spine, so the light count and rooftop treatment are illustrative. [Ryan Hildebrand’s night photograph](https://www.skydb.net/file/830320047/201-17th-street-atlanta/)

Local `pnpm test` passed all 434 web files, including the skin and footprint audit. Full `pnpm build` produced 253 share entries. Both checkout bakes succeeded after restaging the corridor, Sweet Auburn and square-board packs with this checkout's staging scripts. The affected landmark batch held at five day and night draws in both bakes. Runtime draw and program counts, Low geometry delta and matched normal-orbit stills remain pending. The Studio capture ticket was still behind six jobs at the one-hour cutoff, so it was withdrawn before the server started.

Deployment requires **data:bake + rebuild**, then deploy `web/dist`. The coordinator owns integration and merge.

Next action is to queue a new capture at `cam=-284,-4187,330,62,420` in default City, then update this handoff and the PR with the measured results. [Historical stills](../log/ui/201-seventeenth/README.md)
