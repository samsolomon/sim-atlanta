# Greystone at the normal City orbit

All four pairs use a 150 m orbit. The clock is pinned to 14:00 or 23:00 Atlanta time, with `east=1`. The Oval-side view shows the forecourt. The pool-side view checks the existing deck and night treatment from across the building.

![Oval-side approach before and after at 14:00](approach-day.jpg)

[Oval-side approach at 14:00](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T14:00:00-05:00&cam=1586,-3541,90,44,150)

![Oval-side approach before and after at 23:00](approach-night.jpg)

[Oval-side approach at 23:00](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T23:00:00-05:00&cam=1586,-3541,90,44,150)

![Pool side before and after at 14:00](pool-day.jpg)

[Pool side at 14:00](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T14:00:00-05:00&cam=1620,-3535,270,50,150)

![Pool side before and after at 23:00](pool-night.jpg)

[Pool side at 23:00](http://localhost:5305/?view=city&q=high&east=1&ui=classic&dev&slice=0&speed=0&t=2026-11-20T23:00:00-05:00&cam=1620,-3535,270,50,150)

The forecourt shares the existing stone mesh. Run `pnpm data:bake` on the staged inputs before rebuilding `web/dist` because the application source changes the downtown transport bake fingerprint.
