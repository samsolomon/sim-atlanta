# Midsize pickup: 2026 Toyota Tacoma silhouette study

**2026 Toyota Tacoma TRD Sport, Double Cab, 5 ft bed, 4x4.** Open `/?view=models&v=midsizePickup&paint=silver`. This is the first step: one neutral paint, glass, wheels, flares, mirrors, the bed and its wheel housings. No lamps, grille, lettering, badges or livery colours yet. City does not draw it. East Portal and the art-map atlas still use the [older SR5 study](road-midsize-pickup.md), unchanged.

## Dimensions

| Item | Value | Source |
| --- | ---: | --- |
| Length | 5.411 m | [Toyota Canada product summary, 2026 Double Cab 4x4](https://www.toyota.ca/content/toyota/en/vehicles/tacoma/models-specifications.generate.summaries.series-CP4.year-2026.province-ON.powertrain-and-cab-size-doubleCab.pdf), 5 ft bed |
| Width | 1.980 m | same |
| Height | 1.895 m | same |
| Wheelbase / track | 3.350 / 1.677 m | same |
| Bed length / depth | 1.532 / 0.539 m | same |
| Tyre | 265/65R18, radius 0.401 m | same (TRD Sport package) |

These are Toyota Canada's manual 5 ft column. Its base package is the TRD Off-Road, with TRD Sport+ as an option, so the height and track may be the Off-Road's.

The Lab's roof is 1.848 m, and High's aerial fin reaches about 1.884 m against 1.895 m published. Low and City have no fin.

**Measured from the photos:** each photo's camera was solved from the wheel positions and matching points on the body. All six were solved together, with the two sides held symmetrical. The fit is 5.6 to 8.5 pixels (root mean square) on 960-pixel images. Belt, roof corners, windows, mirrors, bed rail and tailgate come from that solve.

**Estimated:** front overhang (0.945 m), rocker height, corner curvature, roof crown, air dam, aerial fin, wheel spokes, wheel-housing width (0.568 m half width).

## Stills beside the photos

Open each photo next to its row. The stills use `paint=silver` as a neutral tone; the Lab entry still offers the older study's eight paints, unreviewed for this truck. The photos are linked, never copied. Daylight only; no night photo was looked for at this stage.

| Photo (angle, date, licence) | High | Low |
| --- | --- | --- |
| [TRD Sport, front left](https://commons.wikimedia.org/wiki/File:24_Toyota_Tacoma_TRD_Sport.jpg): front, left side, wheels. 2025-01-31, CC0 | ![High front left](log/tacoma-2026/high-09.jpg) | ![Low front left](log/tacoma-2026/low-09.jpg) |
| [TRD Sport, front](https://commons.wikimedia.org/wiki/File:2024_Toyota_Tacoma_TRD_Sport_front_view.jpg). 2024-02-13, CC BY-SA 4.0 | ![High front](log/tacoma-2026/high-02.jpg) | ![Low front](log/tacoma-2026/low-02.jpg) |
| [TRD Sport, rear right](https://commons.wikimedia.org/wiki/File:2024_Toyota_Tacoma_TRD_Sport_rear_view.jpg): rear, bed, right side. 2024-02-13, CC BY-SA 4.0 | ![High rear right](log/tacoma-2026/high-03.jpg) | ![Low rear right](log/tacoma-2026/low-03.jpg) |
| [TRD Off-Road, right side](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_9735.jpg). 2024-07-07, CC BY-SA 4.0 | ![High right side](log/tacoma-2026/high-29.jpg) | ![Low right side](log/tacoma-2026/low-29.jpg) |
| [TRD Off-Road, rear left](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_DSC_7353.jpg): rear, left side, bed. 2025-01-06, CC BY-SA 4.0 | ![High rear left](log/tacoma-2026/high-24.jpg) | ![Low rear left](log/tacoma-2026/low-24.jpg) |
| [TRD Off-Road, front right](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_9727.jpg). 2024-07-07, CC BY-SA 4.0 | ![High front right](log/tacoma-2026/high-27.jpg) | ![Low front right](log/tacoma-2026/low-27.jpg) |

A true side view of the two-door XtraCab helped with the nose and arches only: [Tacoma side](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_(side).jpg), 2025-02-18, CC BY 4.0. No true side view of the Double Cab was found.

The TRD Off-Road photos share the TRD Sport's body. Its flares are black plastic where the Sport's are painted, and its wheels and tyres differ. The photos are of 2024 and 2025 model-year trucks; this study assumes the 2026 body is unchanged.

**Known differences in these stills:**

- The nose, tail and doors are blank: lamps, grille, rear step bumper, handles and shut lines come next.
- The flares are thinner than the truck's, and come to a point at the top in Low.
- From a low rear angle, High shows a notch in the far wheel's inner face.
- The air dam is a plain wedge.

## Cost

| Form | Triangles | Packed geometry | Draws |
| --- | ---: | ---: | ---: |
| High | 1,942 | 65.6 KB | 1 |
| Low | 670 | 25.8 KB | 1 |
| City (for a later swap) | 386 | 14.0 KB | 1 |

No textures or programs are added. City's cost is zero in every view: nothing places this truck.

## Shared code

`carShell`'s bed takes an optional `housing`. With it, the dark tub stops under the bed floor and a housing stands over each rear wheel, so the bed can be its real depth. No other car sets it, and their geometry is built as before.
