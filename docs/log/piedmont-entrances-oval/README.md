# Piedmont entrances and Active Oval in City

All pairs use the same 150 m camera before and after, with the clock pinned to 14:00 or 23:00 Atlanta time. The daytime and full-night renders were captured in Orca with the opening canvas and UI hidden.

![Active Oval hub at daylight. Open timber arbor and a granite planter seat at the center of the Oval.](arbor-day.jpg)

[Active Oval hub at daylight, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T14:00:00-05:00&cam=1444.53,-3595.54,30,55,150)

![Active Oval hub at full night. Open timber arbor and a granite planter seat at the center of the Oval.](arbor-night.jpg)

[Active Oval hub at full night, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T23:00:00-05:00&cam=1444.53,-3595.54,30,55,150)

![14th Street entrance at daylight. A small park information board beside the south granite pier.](north-gate-day.jpg)

[14th Street entrance at daylight, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T14:00:00-05:00&cam=1257.17,-3624.26,90,66,150)

![14th Street entrance at full night. A small park information board beside the south granite pier.](north-gate-night.jpg)

[14th Street entrance at full night, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T23:00:00-05:00&cam=1257.17,-3624.26,90,66,150)

![Charles Allen Drive entrance at daylight. A portrait kiosk at the gate and path lamps set outside the paving.](south-gate-day.jpg)

[Charles Allen Drive entrance at daylight, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T14:00:00-05:00&cam=1739,-3112,0,70,150)

![Charles Allen Drive entrance at full night. A portrait kiosk at the gate and path lamps set outside the paving.](south-gate-night.jpg)

[Charles Allen Drive entrance at full night, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T23:00:00-05:00&cam=1739,-3112,0,70,150)

![Lake Clara Meer east bank at daylight. The existing benches turn toward the water from their mapped positions.](lake-bench-day.jpg)

[Lake Clara Meer east bank at daylight, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T14:00:00-05:00&cam=1683,-3383,275,60,150)

![Lake Clara Meer east bank at full night. The existing benches turn toward the water from their mapped positions.](lake-bench-night.jpg)

[Lake Clara Meer east bank at full night, 150 m](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T23:00:00-05:00&cam=1683,-3383,275,60,150)

## Measured render impact

Studio measured current main `64af15be6` against `95c1ed1cc`. Each full-board frame adds 432 triangles. The `east=1` night board goes from 485 to 485 draws and keeps 94 programs. Default High stays at 99 programs at 14:00 and 99 at 22:00. Low east-walk peak heap is 348 MB on base and 351 MB on head. Low east-walk peak geometry is 173 MB and the 150 m Low Piedmont view is 175 MB.

Regenerate the ground and downtown transport bakes with `pnpm data:bake` on the current staged data before rebuilding `web/dist`. The terrain and app source changes invalidate the prior bake fingerprints.
