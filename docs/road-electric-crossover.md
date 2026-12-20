# Electric crossover study

Open the Model Lab at `/?view=models&v=modelYLike` or `/models.html?v=modelYLike`. The model uses the 2025 refreshed Model Y as a proportions and lighting reference. The Lab offers silver, dark grey, white, blue, red and black interpretations of production paints.

## Compare the angles

The Lab stills use a 32° vertical field of view aimed at `(0, 0.77, 0)`. Coordinates are in metres with +z forward. Camera angles are approximated from the photos. The images have separate lighting and lenses, and the Lab uses silver throughout so the shapes are easier to compare. The local side-by-side sizes the road-test profile and the Lab render to approximately the same vehicle length, without stretching either image.

| Angle | Lab still | Photo reference | Camera (x, y, z) |
| --- | --- | --- | --- |
| Front three-quarter, day | [Lab](log/model-y-like/front-day.jpg) | [Damian B Oh, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tesla_Model_Y_Juniper_Stealth_Grey_(3).jpg) | `(6.7, 2.38, 7.1)` |
| Side, day | [Lab](log/model-y-like/side-day.jpg) | [Wheels Alive road test](https://www.wheels-alive.co.uk/wp-content/uploads/2025/06/Tesla-Model-Y-2025-AWD-FD-ext-profile-copy-2.jpg) | `(-10.8, 1.68, 0)` |
| Rear three-quarter, day | [Lab](log/model-y-like/rear-day.jpg) | [Damian B Oh, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tesla_Model_Y_Juniper_Stealth_Grey_(7).jpg) | `(-9, 2.7, -5)` |
| Front three-quarter, night | [Lab](log/model-y-like/front-night.jpg) | [Driving Vision News, launch image at top of page 13](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13) | `(5.8, 2.15, 8.8)` |
| Rear three-quarter, night | [Lab](log/model-y-like/rear-night.jpg) | [Driving Vision News, launch image at lower left of page 13](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13) | `(-8.9, 2.55, -5.8)` |

[Side-profile overlay](log/model-y-like/side-outline.svg) places a hand-traced line from the road-test photo over the Lab still, aligned by body length and tyre contact line. Perspective remains approximate. [Wheels Alive source photo](https://www.wheels-alive.co.uk/wp-content/uploads/2025/06/Tesla-Model-Y-2025-AWD-FD-ext-profile-copy-2.jpg)

## Dimensions

| Dimension | Model target |
| --- | ---: |
| Length | 4.790 m |
| Body width | 1.920 m |
| Height | 1.624 m |
| Wheelbase | 2.890 m |
| Ground clearance, unloaded | 0.167 m |
| Front / rear overhangs | 0.889 / 1.011 m |

The targets use the U.S. Model Y Premium dimensions. Length excludes the plate bracket and width excludes mirrors. The roof height is 33.9% of the body length. The undertray sits 0.167 m above the wheel contact plane, and the outer rocker sits about 0.22 m above it. [Tesla Owner’s Manual dimensions](https://www.tesla.com/ownersmanual/modely/en_us/GUID-1E76B638-7B12-4D9A-8767-94B7F1E92A0E.html)

The 1.624 m roof peak sits near the B-pillar. The rear glass falls roughly 0.39 m from there to the ducktail above the light bar. The raised nose turns down tightly, and deep side glass sits over a full door section. The roof stations, glass openings, nose bevel, approximately 0.36 m tyre radius, arch profiles, mirror and handle locations, and liftgate shape are estimates from the linked views.

The front night image shows a narrow white position bar above separate bumper beam units. The rear shows a broader red wash inside a dark, horizontal recess. The Lab approximates that wash with an emissive surface in the shared vehicle material. Emitter brightness, bar widths and the softened edge of the reflector are estimated from the published images. The night material draws the lamp surfaces without modelling projected road illumination. [Driving Vision News exterior lighting](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13)

## Rendering

One indexed mesh contains 3,080 triangles and uses the existing vehicle material. The wheel openings clip the same lower door surface as the sill, keeping the shape of the panels consistent through the arch. At the same desktop Lab viewport, the crossover used six total draw calls and six shader programs. The existing pickup scene used eight calls and six programs, including its scale sedan. The crossover is a Lab entry only.
