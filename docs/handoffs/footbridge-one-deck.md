# Park Drive Northeast bridge (#1121)

Codex owns integration on `samsolomon/footbridge-one-deck`, based on `e1c4c4474`. Park Drive's OSM pedestrian centerline (61490793) and both sidewalks (1389725669 and 1389725671) share one inferred tread, two outer parapets and one set of supports. The sidewalk attachment pass requires both walks to span the same banks on opposite sides. It preserves earlier attachments to ordinary road bridges and the Gulch's fitted geometry.

[Issue audit](https://github.com/samsolomon/sim-atlanta/issues/1121#issuecomment-7861657583) lists the other nearby ways and the vehicular spans that need separate grade and approach checks.

The two-tier Park Drive regression fails on the base and passes with the fix. The four focused suites passed 20 tests. Offline software road lint and all 195 wall runs per tier match downtown's baseline exactly. On S4, stacked walk area stayed at 5 m² and open edges at 0 m. Measured step length rose from 0 to 1 m without adding a step site.

Release staging needs `pnpm data:bake` before `pnpm build`. The terrain source edit changes the bake fingerprint.

Matched 150 m City camera `1903,-3600,145,51,150` with `east=1`, high tier, December 14 at 14:00 and 22:00. [Daylight](../log/2026-12-19-park-drive-deck-day.jpg) · [Night](../log/2026-12-19-park-drive-deck-night.jpg).
