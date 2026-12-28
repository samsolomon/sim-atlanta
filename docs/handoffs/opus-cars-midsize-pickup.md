# Midsize pickup (Tacoma class), Model Lab only

Refs #1071. City is unchanged: nothing places this truck yet. Study, sources and estimates: [road-midsize-pickup.md](../road-midsize-pickup.md).

![High, Low and night views](../log/opus-cars/midsize-pickup-views.webp)

| | High | Low |
| --- | ---: | ---: |
| Triangles | 2,550 | 638 |
| Draw calls | 1 | 1 |
| Geometry, packed | 106.1 KB | 24.8 KB |
| Textures and programs added | 0 | 0 |

- **City form:** passes the 390-triangle and 18 KB tests.
- **Beside photos:** [day and night from three photo angles](../log/opus-cars/midsize-pickup-photo-angles.webp). The study links the photo for each row and lists the differences.
- **City size:** [next to City's full-size pickup at the same Low camera, by day, in winter overcast and at night](../log/opus-cars/pair5-city-low.webp).
- **Paint:** [eight Toyota colours](../log/opus-cars/midsize-pickup-paints.webp), tinted per instance.
- **Shared code:** `carShell` takes an optional `bed`, which draws an open bed in place of the tail deck. The other cars don't set it.
- **Known limits:** the bed is about 14 cm shallower than the real one. No night photo was found. In Low the wheels are plain discs.
