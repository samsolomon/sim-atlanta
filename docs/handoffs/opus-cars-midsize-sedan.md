# Midsize sedan (Camry class), Model Lab only

Refs #1071. City is unchanged: nothing places this car yet. Study, sources and estimates: [road-midsize-sedan.md](../road-midsize-sedan.md).

![High, Low and night views](../log/opus-cars/midsize-sedan-views.webp)

| | High | Low | City form |
| --- | ---: | ---: | ---: |
| Triangles | 2,236 | 410 | 356 |
| Draw calls | 1 | 1 | 1 |
| Geometry, packed | 85.5 KB | 16.7 KB | 13.3 KB |
| Textures | 0 | 0 | 0 |
| Programs added | 0 | 0 | 0 |

- **High is new.** City's High sedan today is 1,176 triangles and 125.2 KB. This one has more triangles and fewer bytes. Its test ceiling is 2,300: four times its light Low form would be only 1,640.
- **High, City size:** [today's sedan and this one, front, rear and night](../log/opus-cars/high-sedan-city.webp).
- **Low, City size:** [next to today's car at the same Low camera, day and night](../log/opus-cars/pair3-city-low.webp).
- **Paint:** seven Toyota colours, tinted per instance. Day, winter overcast and night: [High](../log/opus-cars/high-sedan-paints-city.webp), [Low](../log/opus-cars/pair3-city-paints.webp).
- **Use:** in City's Low tier the sedan could go from 1,176 to 410 or 356 triangles. The two cars differ: City's sedan follows the 2017 Camry, and this one the 2026.
- **Correction rounds:** lamp and grille bands floated off the coarse nose, so they now lie on its flat facets. In High, the boot lip floated like a wing, the hood folded over itself by the lamps, the lamps ran too far back, and a door fold drawn as a line read as a wire; it is now shaped into the doors.
- **Known limits:** no night photo was found. Side photos turned up after Low was approved and showed its side glass 0.18 m too far back. Low and City form now end the glass where High does, with the same triangle counts ([before and after at City size](../log/opus-cars/midsize-sedan-glass-city.webp); the older Low stills show the glass before this change); their shoulders are still fuller.
- **Builder time:** not measured for High. About 0.3 hours for Low, the minivan and the City-form detail level together.
