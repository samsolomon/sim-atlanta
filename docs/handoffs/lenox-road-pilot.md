# Lenox Road · High camera pilot · 31 December 2026

Refs #1517. Roads owner. Branch `samsolomon/lenox-road-pilot-1517` on 963346b45. For Sam’s picture review only. No visitor rollout.

The camera build adapts #1541 to R86’s approach record. One street, 318 m along Lenox Road excluding the existing hood slab and short intersection returns. The driveway loop and residential block keep paint. Crossings, verge width, curb returns and lighting are inferred. The transform checks its anchors and reads the marked strip. No tracked edits to bridge or the waiting picture.

With the R86 road pin and matching baked app data, run the web Vite build with `--config scripts/tiles/modelled-roads.config.ts --mode camera-test` and `CITY_STRIP_ROAD=1`. Serve its matching strip, compare High with and without `&modelledRoads=1`. Use `3053,-10193,20,40,150`, `3089,-10127,-65,55,150`, `3096,-10068,5,42,150` and `3093,-9974,12,40,150`. The Studio comparison is in `1517-joints/lenox.html`.

- +9,019 triangles while active. Measured maximum strip reservation in these views 1,184,901 / 5,500,000, with 159 draws and 132,517,748 bytes. +676,425 B per buffer copy. No extra draw, texture allocation or program. Four same-page on/off pairs at 95 programs. Low paint and reservations unchanged across four stops, cold Low program samples differ by two before converging.
- West replay with the query enabled on High and Low matched 98 and 83 programs. Fifteen focused tests and the script type check passed. No device timing.
- Compare the day and night junction first. The curb returns and crossings are clear, but pools dim and a few paint edges still show at the hood. The whole batch still changes at 1,200 m. Inspect 1,190 / 1,210 m before deciding whether to fund a distance fade. Keep the study off in production.
