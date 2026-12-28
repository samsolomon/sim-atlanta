# Off-road SUV (Wrangler class), Model Lab only

Refs #1071. City is unchanged: nothing places this car yet. Study, sources and estimates: [road-offroad-suv.md](../road-offroad-suv.md).

![High, Low and night views](../log/opus-cars/offroad-suv-views.webp)

| | High | Low | City form |
| --- | ---: | ---: | ---: |
| Triangles | 1,495 | 639 | 389 |
| Draw calls | 1 | 1 | 1 |
| Geometry, packed | 54.9 KB | 25.4 KB | 14.9 KB |
| Textures | 0 | 0 | 0 |
| Programs added | 0 | 0 | 0 |

- **City size:** [next to today's car at the same Low camera, day and night](../log/opus-cars/pair4-city-low.webp).
- **Paint:** seven Jeep colours, tinted per instance. Hydro Blue and Reign are left out because they read as service colours. Keep red rare. [Day, winter overcast and night check](../log/opus-cars/pair4-city-paints.webp).
- **Own body:** the flat wings, exposed wheels and spare don't fit the shared shell. It shares the wheels, mirrors, strips and packing.
- **Correction rounds:** exposed wheels showed open backs and missing tread, so `wheel` has an `open` option. The windscreen was widened to close a dark sliver at each pillar. The cross-review found the City form's bumpers open at the ends, so they are closed.
- **Known limits:** the side view is of a Sahara on larger tyres. No night photo was found.
- **Builder time:** see the [full-size SUV handoff](opus-cars-full-size-suv.md).
