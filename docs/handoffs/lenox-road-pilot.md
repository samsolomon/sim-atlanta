# Lenox Road · connected High camera pilot · 31 December 2026

Refs #1517. Roads owner. Branch `samsolomon/lenox-road-pilot-1517` on #1559. Picture review only. R87 excludes both. No visitor rollout.

The model crosses both leaves of East Paces Ferry between the station access and Oak Valley, with Lenox Road from Wright to Ferncliff Court, the two Ferncliff arms and service access through the dropped walks. The hood owns the central slab. The built area ends at junctions. Small painted side streets meet at the kerb. No shoulder stripe or end fade. Widths and stripe patterns are inferred.

Overture 2026-11-18.0 identifies two crosswalks at Lenox and East Paces Ferry. East `f133bcbe-6998-41de-9149-bcc5c9ba002e` and south `cbfd0aaa-9837-4bda-9f25-ce338b4251f3` get illustrative stripes. North `3ec7ef73-41af-4ba9-a9ec-4757306d07ad` and west `6404dd32-8503-4c30-9c0f-ba749906b7b3` are unclassified footways. Paint status is unknown there.

Use R86 marked strip c6285d53 and matching baked app data. Build web Vite with `--config scripts/tiles/modelled-roads.config.ts --mode camera-test` and `CITY_STRIP_ROAD=1`. Serve with its matching strip. Compare High with and without `&modelledRoads=1` by day and night at `3053,-10193,20,40,150`, `3089,-10127,-65,55,150`, `3096,-10068,5,42,150` and `3093,-9974,12,40,150`. Low keeps paint.

The study reuses the rail approach draw and gate. Both leaves must be sharp. The lamp estimate samples the baked pool alpha and compensates for the midnight hemisphere at vertices. Twilight, shadows, the perimeter of the pilot and the 1,200 m removal need separate release checks. Use the base street paint if capacity is refused.
