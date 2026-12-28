# City traffic forms of the shaped cars

Refs #1071. City traffic at Low draws these: [city-traffic-cars.md](../city-traffic-cars.md). Each car has a third, smaller form made for City traffic at Low. It uses the same curves and parts as Low, cut as few times as the silhouette allows.

![Today's cars, the Lab Low forms and the City forms at the same Low camera](../log/opus-cars/city-forms.webp)

| Car | City form | Geometry | Lab Low |
| --- | ---: | ---: | ---: |
| Compact SUV (CR-V class) | 384 triangles | 15.4 KB | 666 |
| Three-row SUV (Telluride class) | 380 | 14.8 KB | 692 |
| Hatchback (Civic class) | 378 | 14.9 KB | 614 |
| Small electric hatch (R3 as revealed) | 376 | 15.6 KB | 608 |
| Midsize sedan (Camry class) | 356 | 13.3 KB | 410 |
| Minivan (Odyssey class) | 364 | 14.0 KB | 660 |
| Full-size SUV (Tahoe class) | 388 | 15.2 KB | 694 |
| Off-road SUV (Wrangler class) | 389 | 14.9 KB | 639 |
| Electric crosshatch (IONIQ 5 class) | 388 | 15.4 KB | 700 |

Today's boxy SUV is 392 triangles and 47.0 KB, and City's sedan is 1,176 triangles and 125.2 KB.

- **All nine together:** 133 KB of geometry, with no new textures or programs. Each model added is one more instanced draw, plus its shadow draw.
- **Above the target:** the brief asked for about 350. Only the sedan and minivan are close. The rest are 376 to 389, held under 390 by a test.
- **What they drop:** arch trim (the R3 class keeps it), roof rails, the running board, small grille and lamp detail, and tread hidden by the body.
- **To see one:** open the car in the Lab at Low with `&form=city`, for example `/models.html?v=minivan&tier=low&form=city`.
- **To build one:** pass `{ near: false, lean: true }` to the car's builder, or `{ city: true }` for the sedan.
- **For whoever places them:** keep the electric hatch very rare because the R3 is not on sale. City weights paint for the map instead of the real mix, because black cars vanish on its navy roads.
