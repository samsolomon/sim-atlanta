# Midsize pickup (Tacoma class), Model Lab only

Refs #1071. City is unchanged: nothing places this truck yet. Study, sources and estimates: [road-midsize-pickup.md](../road-midsize-pickup.md).

![High, Low and night views](../log/opus-cars/midsize-pickup-views.webp)

| | High | Low | City form |
| --- | ---: | ---: | ---: |
| Triangles | 2,556 | 640 | 374 |
| Draw calls | 1 | 1 | 1 |
| Geometry, packed | 106.0 KB | 24.8 KB | 14.2 KB |
| Textures and programs added | 0 | 0 | 0 |

- **Beside photos:** [day and night from three photo angles](../log/opus-cars/midsize-pickup-photo-angles.webp). The study links the photo for each row and lists the differences.
- **City size:** [next to City's full-size pickup at the same Low camera, by day, in winter overcast and at night](../log/opus-cars/pair5-city-low.webp).
- **Paint:** [eight Toyota colours](../log/opus-cars/midsize-pickup-paints.webp), tinted per instance.
- **Shared code:** `carShell` takes an optional `bed`, which draws an open bed in place of the tail deck. The other cars don't set it.
- **Bed corners:** the tailgate's cap used to run back over the bed rails and stick out past the rounded corner. Both now stop at the body's own edge ([before and after](../log/opus-cars/midsize-pickup-bed-corner.webp)), and a test covers all three forms.
- **Known limits:** the bed is about 14 cm shallower than the real one. No night photo was found. In Low the wheels are plain discs.
