# Compact SUV (CR-V class), Model Lab only

Refs #1071. City is unchanged: nothing places this car yet. Study, sources and estimates: [road-compact-suv.md](../road-compact-suv.md).

![City Low camera: today's box, compact SUV, three-row SUV, day and night](../log/opus-cars/pair1-city-low.webp)

| | High | Low |
| --- | ---: | ---: |
| Triangles | 2,624 | 666 |
| Draw calls | 1 | 1 |
| Geometry, packed | 114.5 KB | 27.8 KB |
| Textures | 0 | 0 |
| Programs added | 0 | 0 |

- **Programs:** City Low held 81 programs while the boxy SUV, this car and the three-row SUV were swapped in with the shared vehicle material.
- **Shared kit:** `car-parts.ts` (strips, wheels, mirrors, packing, 12-triangle far box) and `car-body.ts` (shell from side-view tables). High and Low sample the same curves.
- **Paint:** eight catalogue colours, tinted per instance. [Day, winter overcast and night check](../log/opus-cars/pair1-city-paints.webp): the dark gray and blue were lifted and warmed so they stand clear of the navy road, white keeps its shading, and black keeps its shape through glass, wheels and lamps.
- **Traffic weights, for whoever places it:** mostly white, black, grey and silver, then blue and red, with green rare. [Axalta's 2025 US figures](https://www.motor1.com/news/784678/most-popular-car-color-america-2025/) put white at 29%, silver near 7% and blue near 6%.
- **Correction rounds:** the first pass had a square hood step, sight lines through the arches and overlays sinking at the corners. The hood now falls with the nose, a dark tub closes the arches, and bands on curved ends are cut finer. Low went from 814 to 666 triangles. The cross-review found hairline gaps at the roof, pillars and shoulder. Neighbouring panels now share their edges, and a test sweeps the whole top for gaps.
- **Known limits:** no night photo found, so lit shapes follow the daytime lenses. The EX-L photos are of the 2023 car.
- **Builder time:** about half an hour for this car, the three-row SUV and the shared kit together, waits included.
