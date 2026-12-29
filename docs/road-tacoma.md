# Midsize pickup: 2026 Toyota Tacoma study

**2026 Toyota Tacoma TRD Off-Road, Double Cab, 5 ft bed, 4x4.** Open `/?view=models&v=midsizePickup&paint=red`. It has its own body mesh: the flares, lamps and grille are cut into the skin instead of laid over it. No lettering or badges. City does not draw it. East Portal and the art-map atlas still use the [older SR5 study](road-midsize-pickup.md), unchanged.

**Paints:** Ice Cap (`white`), Underground (`grey`) and Supersonic Red (`red`, a premium colour), from the 2026 range in [Toyota USA's release of 13 November 2025](https://pressroom.toyota.com/the-2026-toyota-tacoma-adventure-awaits/). The release lists the range for the whole line, not by trim. The hex values are estimates.

## Dimensions

| Item | Published | Lab | Source |
| --- | ---: | ---: | --- |
| Length | 5.411 m | 5.43 m | [Toyota Canada product summary, 2026 Double Cab 4x4](https://www.toyota.ca/content/toyota/en/vehicles/tacoma/models-specifications.generate.summaries.series-CP4.year-2026.province-ON.powertrain-and-cab-size-doubleCab.pdf), manual 5 ft column (TRD Off-Road) |
| Width, over the flares | 1.980 m | 1.98 m (2.17 m over the mirrors) | same |
| Height | 1.895 m | High 1.89 m to the top of the aerial fin; Low 1.86 m and City 1.85 m, with none | same |
| Wheelbase / track | 3.350 / 1.677 m | 3.350 / 1.678 m | same |
| Bed depth | 0.539 m | High 0.58 m; Low and City 0.39 m | same |
| Tyre | 265/70R17 (0.401 m; the redo's brief said 265/65R18 at the same radius) | radius 0.401 m, 0.265 m wide | same |

**Measured from photos:** each photo's camera was solved from the wheels and shared body points, with the two sides held symmetrical. The fit is 5.4 to 8.9 pixels (root mean square) on 960-pixel images.

**Estimated:** front overhang, lower edge of the doors, fender and flare outlines, how far the doors are drawn in, corner curvature, roof crown, hood centre, bumpers, tail lamp graphics, fin and wheel spokes.

## Stills beside the photos

Renders only. Open each photo next to its row; the cameras are solved from those photos. The photos are linked, never copied.

![Front left, right side and rear left: High, Low, and City at street distance](log/tacoma-opus/sheet.jpg)

| Row | Photo | Date, licence, author | Full size |
| --- | --- | --- | --- |
| Front left | [IMG_4444](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_4444.jpg) | 2026-01-18, CC BY-SA 4.0, Alexander Migl | [High](log/tacoma-opus/high-front-left.jpg), [Low](log/tacoma-opus/low-front-left.jpg), [City](log/tacoma-opus/city-front-left.jpg) |
| Right side and bed | [IMG_9735](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_9735.jpg) | 2024-07-07, CC BY-SA 4.0, Alexander-93 | [High](log/tacoma-opus/high-right-side.jpg), [Low](log/tacoma-opus/low-right-side.jpg), [City](log/tacoma-opus/city-right-side.jpg) |
| Rear left | [DSC_7353](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_DSC_7353.jpg) | 2025-01-06, CC BY-SA 4.0, Alexander Migl | [High](log/tacoma-opus/high-rear-left.jpg), [Low](log/tacoma-opus/low-rear-left.jpg), [City](log/tacoma-opus/city-rear-left.jpg) |

Front left is Ice Cap, to match its photo. The other two photos show an orange-red truck, drawn here in Supersonic Red. Underground has no still.

![In one row with the R3, R2 and Tahoe studies, High then Low](log/tacoma-opus/row.jpg)

Also used to solve the cameras and shared body points: [front right](https://commons.wikimedia.org/wiki/File:Toyota_Tacoma_TRD_Off_Road_(N400)_IMG_9727.jpg) (2024-07-07, CC BY-SA 4.0), and three TRD Sport photos, which share the body: [front left](https://commons.wikimedia.org/wiki/File:24_Toyota_Tacoma_TRD_Sport.jpg) (2025-01-31, CC0), [front](https://commons.wikimedia.org/wiki/File:2024_Toyota_Tacoma_TRD_Sport_front_view.jpg) and [rear right](https://commons.wikimedia.org/wiki/File:2024_Toyota_Tacoma_TRD_Sport_rear_view.jpg) (2024-02-13, CC BY-SA 4.0). The 2024 and 2025 trucks are assumed to share the 2026 body.

**2026 front check:** the front-left row uses a photo dated 2026-01-18; its model year is not stated. The only photo labelled 2026 is the [SIAM show truck](https://commons.wikimedia.org/wiki/File:2026_Toyota_Tacoma_SIAM_2026.JPG) (2026-01-16, public domain, Bull-Doser). Its front matches in layout: a hex-mesh grille, slim high lamps over slotted vents and a black lower bumper. It is a show truck with a roof rack, hood stripes and 18-inch wheels, none of which this study copies; its trim is not stated.

**Night:** no lit night photo of this truck was found, so what lights is illustrative. This is a recorded gap. [High, Low and City at night](log/tacoma-opus/night.jpg).

**Known differences:**

- High's grille has hexagonal openings in a flat plate. Low and City have a dark panel in the same frame.
- The lamp is a plain dark band; the real one drops to a point at its inner end.
- The bumper's corners are smoother than the real truck's folded ones.
- Low and City have plain disc wheels, a shallow bed and no waist line in the doors. City leaves out the vents, door handles and shut lines.
- The real tail lamp's inner graphics are simplified to a lit bracket in High and one lit bar in Low and City.

## Cost

| Form | Triangles | Cap | Packed geometry | Draws |
| --- | ---: | ---: | ---: | ---: |
| High | 2,428 | 2,498 (the R2's count) | 87.1 KB | 1 |
| Low | 680 | 700 | 25.1 KB | 1 |
| City (for a later swap) | 422 | 422, allowed for this truck; the others have 390 | 14.7 KB | 1 |

No textures or programs are added. City's cost is zero in every view: nothing places this truck.

## Code

The mesh is `road-tacoma.ts` alone. It uses the car kit's colours, mirrors, strips and packer, and leaves the shared shell (`car-body.ts`), which City's cars use, unchanged. One table of cross-sections drives all three forms.

The shared shell checks in `road-cars.test.ts` run on this truck too, with three exceptions: behind the cab its real-depth bed may be seen down to the floor, its City cap is 422 (allowed by the coordinator on 28 December 2026), and it needs three paints rather than five.
