# Shaped cars in City traffic

Refs #1071. How it works, shares, cost and stills: [city-traffic-cars.md](../city-traffic-cars.md).

- **Live with no switch.** It needs `pnpm data:bake`, a `web/dist` rebuild and a deploy. The map data is unchanged, but any site code change makes the baked downtown streets stale, and the page then builds them itself.
- **Still to do:** `pnpm test:perf` in the performance window, and the phone gate. If a High view is tight, the High sedan goes to its Low form first. No ceiling rises.
- **Low has no view with ten cars.** The most in plain sight at once was five, so the mix picture is High only.
- **Last to replace:** the boxy SUV in East Portal and the art map.
- **Next cars:** a compact crossover and a midsize pickup, on their own branches.

Phone gate views (tap nothing, let each settle):

| Row | URL |
| --- | --- |
| Peachtree, close | `/?view=city&cam=703,-3094,-71,50,150` |
| Connector, close | `/?view=city&cam=-735,1016,-97,50,150` |
| Downtown, close | `/?view=city&cam=85,475,52,50,150` |
| Connector, wide | `/?view=city&cam=80,-2300,200,45,1100` |
| North interchange, heaviest | `/?view=city&cam=-169,-4542,173,68,800` |

Add `&t=2026-12-29T07:00:00-05:00` for the busiest hour and `&t=2026-12-29T19:00:00-05:00` for night with the lamps lit.
