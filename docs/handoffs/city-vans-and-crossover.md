# The crossover, vans and box truck in City traffic

Refs #1071. Shares, counts, cost and stills: [city-traffic-cars.md](../city-traffic-cars.md).

- **New in traffic:** the compact crossover and box truck on both tiers, and the work van and step van on High. Low has no van slots.
- **Live with no switch.** It needs `pnpm data:bake`, a `web/dist` rebuild and a deploy. The map data is unchanged.
- **Held back:** the midsize pickup. Its body reads as the older truck and is being redone in its own PR. Its fixes are in the Model Lab: tail lamps on the corners, closed far wheels and no gap beside the bed.
- **Next:** the R2 rebuild replaces the R2 body that City draws now.
- **One more draw per layer** is allowed on Low arterials, 8 instead of 7. Main draws every crossover slot with another car's batch, and the crossover needs its own.
- **Long vans and distant cars:** the step van is 8.3 m long, so layers fade it later than a car. Distant SUVs may share one body so that the electric cars keep their slots.
- **See all four at once:** `/?view=city&cam=-674,-4144,102,64,2000&t=2026-12-29T10:30:00-05:00` on High. They are small from there. The work van drives downtown and on the Connector, and the step van only in Midtown.
- **Model fixes, before and after:** [stills](../log/opus-cars/vans-model-fixes.webp).
- **Still to do:** the phone gate. The views in the [cars handoff](city-traffic-cars.md) cover it.
