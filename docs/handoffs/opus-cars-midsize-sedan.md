# Low midsize sedan (Camry class), Model Lab only

Refs #1071. City is unchanged: nothing places this car yet. Study, sources and estimates: [road-midsize-sedan.md](../road-midsize-sedan.md).

![High, Low and night views](../log/opus-cars/midsize-sedan-views.webp)

| | High | Low | City form |
| --- | ---: | ---: | ---: |
| Triangles | 1,176 (City’s sedan, unchanged) | 410 | 356 |
| Draw calls | 1 | 1 | 1 |
| Geometry, packed | 125.2 KB | 16.7 KB | 13.3 KB |
| Textures | 0 | 0 | 0 |
| Programs added | 0 | 0 | 0 |

- **City size:** [next to today's car at the same Low camera, day and night](../log/opus-cars/pair3-city-low.webp).
- **Paint:** seven Toyota colours, tinted per instance. In the Lab, High shows City’s existing sedan in the same seven colours. [Day, winter overcast and night check](../log/opus-cars/pair3-city-paints.webp).
- **Use:** in City's Low tier the sedan could go from 1,176 to 410 or 356 triangles. The two cars differ: City's sedan follows the 2017 Camry, and this one the 2026.
- **Correction rounds:** lamp and grille bands floated off the coarse nose, so they now lie on its flat facets.
- **Known limits:** no true side view and no night photo were found, so the profile is an estimate.
- **Builder time:** about 0.3 hours for this car, the minivan and the City-form detail level together.
