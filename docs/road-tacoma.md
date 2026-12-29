# Midsize pickup: 2026 Toyota Tacoma study

**2026 Toyota Tacoma TRD Off-Road, Double Cab, 5 ft bed, 4x4.** Open `/?view=models&v=midsizePickup&paint=red`. It has black flares, glass, wheels, the bed, simple lamps, a grille and three paints. No lettering or badges. City does not draw it. East Portal and the art-map atlas still use the [older SR5 study](road-midsize-pickup.md), unchanged.

**Paints:** Ice Cap (`white`), Underground (`grey`) and Supersonic Red (`red`, a premium colour), from the 2026 range in [Toyota USA's release of 13 November 2025](https://pressroom.toyota.com/the-2026-toyota-tacoma-adventure-awaits/). The release lists the range for the whole line, not by trim. The hex values are estimates.

## Dimensions

| Item | Published | Lab | Source |
| --- | ---: | ---: | --- |
| Length | 5.411 m | 5.44 m | [Toyota Canada product summary, 2026 Double Cab 4x4](https://www.toyota.ca/content/toyota/en/vehicles/tacoma/models-specifications.generate.summaries.series-CP4.year-2026.province-ON.powertrain-and-cab-size-doubleCab.pdf), manual 5 ft column (TRD Off-Road) |
| Width, over the flares | 1.980 m | 1.98 m (2.17 m over the mirrors) | same |
| Height | 1.895 m | High 1.89 m to the top of the aerial fin; Low and City 1.86 m, with none | same |
| Wheelbase / track | 3.350 / 1.677 m | 3.350 / 1.678 m | same |
| Bed depth | 0.539 m | High 0.58 m; Low and City 0.39 m | same |
| Tyre | 265/70R17 | radius 0.401 m | same |

**Measured from photos:** each photo's camera was solved from the wheels and shared body points, with the two sides held symmetrical. The fit is 5.4 to 8.9 pixels (root mean square) on 960-pixel images.

**Estimated:** front overhang, rocker height, fender and flare outlines, how far the doors are drawn in, corner curvature, roof crown, hood centre, bumper, air dam, fin and wheel spokes.

## Stills beside the photos

[All three angles on one sheet](log/tacoma-2026/sheet-3.jpg), renders only.

Open each photo next to its row. The photos are linked, never copied. Front left is Supersonic Red, right side Underground, rear left Ice Cap.

| Photo (angle, date, licence, author) | High | Low |
| --- | --- | --- |
| [Front left](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_4444.jpg). 2026-01-18, CC BY-SA 4.0, Alexander Migl | ![High front left](log/tacoma-2026/high-25.jpg) | ![Low front left](log/tacoma-2026/low-25.jpg) |
| [Right side and bed](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_9735.jpg). 2024-07-07, CC BY-SA 4.0, Alexander-93 | ![High right side](log/tacoma-2026/high-29.jpg) | ![Low right side](log/tacoma-2026/low-29.jpg) |
| [Rear left, tail and bed](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_DSC_7353.jpg). 2025-01-06, CC BY-SA 4.0, Alexander Migl | ![High rear left](log/tacoma-2026/high-24.jpg) | ![Low rear left](log/tacoma-2026/low-24.jpg) |

Also used to solve the cameras and shared body points: [front right](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_9727.jpg) (2024-07-07, CC BY-SA 4.0), and three TRD Sport photos, which share the body: [front left](https://commons.wikimedia.org/wiki/File:24_Toyota_Tacoma_TRD_Sport.jpg) (2025-01-31, CC0), [front](https://commons.wikimedia.org/wiki/File:2024_Toyota_Tacoma_TRD_Sport_front_view.jpg) and [rear right](https://commons.wikimedia.org/wiki/File:2024_Toyota_Tacoma_TRD_Sport_rear_view.jpg) (2024-02-13, CC BY-SA 4.0). The 2024 and 2025 trucks are assumed to share the 2026 body.

**2026 front check:** the front-left row uses a photo dated 2026-01-18; its model year is not stated. The only photo labelled 2026 is the [SIAM show truck](https://commons.wikimedia.org/wiki/File:2026_Toyota_Tacoma_SIAM_2026.JPG) (2026-01-16, public domain, Bull-Doser). Its front matches in layout: a hex-mesh grille, slim high lamps over slotted vents and a black lower bumper. It is a show truck with a roof rack, hood stripes and 18-inch wheels, none of which this study copies; its trim is not stated.

**Night:** no lit night photo of this truck was found. Night lighting is illustrative, and this is a recorded gap.

**Known differences:**

- The grille is a grid of square openings in High and a flat panel in Low, not a hex mesh.
- The headlamps are slim dark units with a light line along the top; City has the line alone. Lamps are flat. There is no handle, tailgate recess, recovery hook or step detail.
- The bumper's dark centre is one flat panel, with no tow hitch. It is 1.81 m wide, narrower than the body, and its squared ends show past the rounded rear corners.
- From some front angles a row of small dashes shows above the far bed rail, and the tail lamps stand a few centimetres proud of the corner.
- The mirrors are black; the real truck's caps are painted.
- Low's wheels are City's eight-sided ones, and its bed is shallow.

## Cost

| Form | Triangles | Cap | Packed geometry | Draws |
| --- | ---: | ---: | ---: | ---: |
| High | 2,382 | 4 × Low (2,792) | 91.5 KB | 1 |
| Low | 698 | 700 | 28.5 KB | 1 |
| City (for a later swap) | 422 | 422, allowed for this truck; the others have 390 | 15.1 KB | 1 |

No textures or programs are added. City's cost is zero in every view: nothing places this truck.

## Shared code

`carShell` takes two opt-in shapes that no other car sets, so theirs are built as before. `squareArch` cuts a flat-topped wheel opening. `bed.housing` stops the dark tub under the bed floor and stands a housing over each rear wheel.

The shared shell checks in `road-cars.test.ts` run on this truck too, with three exceptions: behind the cab its real-depth bed may be seen down to the floor, its City cap is 422 (allowed by the coordinator on 28 December 2026), and it needs three paints rather than five.
