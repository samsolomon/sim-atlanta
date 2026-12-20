# Full-size road pickup study

The [Model Lab](/models.html?v=f150) has two badge-free 2027 F-150 body configurations. Its trim control switches between the XLT SuperCrew and the XL Regular Cab. High shows the close mesh and Low shows the mesh intended for traffic. A midsize sedan follows 3 m behind for scale.

## Dimensions

| Dimension | 2027 XLT SuperCrew 4×4, 5.5 ft box | 2027 XL Regular Cab 4×4, 8 ft box | Source |
| --- | ---: | ---: | --- |
| Overall length | 232.0 in (5.893 m) | 228.1 in (5.794 m) | Ford technical specs, pp. 5–6 |
| Width excluding mirrors | 79.9 in (2.029 m) | 79.9 in (2.029 m) | Ford technical specs, pp. 5–6 |
| Cab height, empty | 77.1 in (1.958 m) | 76.7 in (1.948 m) | Ford technical specs, pp. 5–6 |
| Wheelbase | 145.4 in (3.693 m) | 141.5 in (3.594 m) | Ford technical specs, pp. 5–6 |
| Inside box length at floor | 67.1 in (1.704 m) | 97.6 in (2.479 m) | Ford technical specs, p. 7 |
| Front bumper to back of cab | 155.6 in (3.952 m) | 121.2 in (3.078 m) | Ford technical specs, pp. 5–6 |
| Wheels and tyres | 18 in alloy, 275/65R18 | 17 in painted steel, 265/70R17 | Ford technical specs, p. 7 |

Ford lists the 8 ft box on the two-door Regular Cab and the 5.5 ft box on the four-door SuperCrew. The short-box crew truck is 3.9 in longer overall despite having 30.5 in less load-floor length. [Ford 2027 F-150 technical specifications](https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2027/specs/2027_Ford_F-150_Tech_Specs.pdf#page=5) · [XL Regular Cab 8 ft configuration](https://www.myvendorlink.com/external/vfile?d=vrf&ft=b&i=313&s=181131&sv=0&v=113439#page=1)

The high hood (about 1.45 m at the cowl), 1.40 m bed rails, 1.29 m window sill, roof corner breaks, wheel openings, glass and bumper contours are estimates. Both meshes use 0.822 m tyres for the Lab study. The XL’s 0.62 m rocker and wider rear opening are modelled estimates. Its roof and box floor follow Ford’s 4×4 figures at 1.948 m and 0.902 m. The rear opening is centred 35 mm ahead of the axle. The meshes simplify the XLT's revised grille, the XL's dark bumper and grille, and the bed and tailgate. The XLT uses a bright grille and bumper finish offered on that trim. The XLT side trace uses a photographed body with dark trim and the same cab and bed proportions. [Ford 2027 design changes](https://www.fromtheroad.ford.com/us/en/articles/2026/2027-ford-f-150-specs-features) · [Ford XLT exterior options](https://www.ford.com/trucks/f150/models/xlt/)

## Reference views and lighting

- The 2027 XLT photos show the four-door body, tall fascia, stacked reflector units separated by an amber strip, the revised grille, and red lenses reaching into the box sides. [Front](https://pictures.dealer.com/fd-FD_DEALERSERVICES_IMAGES/9e5d2b1016fb745a01fe7b9d4b032c3a.jpg) · [Side](https://pictures.dealer.com/fd-FD_DEALERSERVICES_IMAGES/b8cf4817ef5d72cfb96eafc0ea183e92.jpg) · [Rear](https://pictures.dealer.com/fd-FD_DEALERSERVICES_IMAGES/bb65af63fca9184399d3f3be9f3da0ec.jpg)
- The 2027 XL gallery shows the short two-door cab, long bed, steel wheels and dark bumper. Its rendering presents an amber stripe and a short amber outer return in the front assembly. [Front](https://vehicle-images.carscommerce.inc/1f06-110008221/1FTMF1L53VKD31485/adb8f5600dea663c90bd7096322b810a.jpg) · [Side](https://vehicle-images.carscommerce.inc/4b8e-110008221/1FTMF1L53VKD31485/999b62a7877ada79b9ecda085897aa7c.jpg) · [Rear](https://vehicle-images.carscommerce.inc/a0db-110008221/1FTMF1L53VKD31485/e732d8b499095b2b465142dc387193f3.jpg)
- Matched 2027 outdoor night photos were unavailable. The same-generation 2021 Platinum night photo shows white light across the top and outside of the lamp pods, an amber horizontal segment, and white fog lamps. The meshes use bright outboard C-clamps with upper and lower arms that meet the grille slats. The slats are reflective trim. The lens faces, amber markers and red rear lenses use the shared lamp material. The XLT adds lit bumper fog lamps. The red rear lighting and emitter brightness are estimated from the daytime assemblies and the shared vehicle material. [Ford Authority night view](https://fordauthority.com/wp-content/uploads/2022/06/2021-Ford-F-150-Platinum-PowerBoost-FA-Garage-Night-Exterior-001-front-headlights-DRLs-1200x900.jpg)

## Model Lab stills

Each composite compares the first 2027 Lab pass to the revised model at matched cameras in daylight and at night. The near-orthographic side stills use cyan traces. The horizontal scale comes from the published wheelbase and the vertical scale from the published cab height above the tyre contact line. Wheel circles use the diameter measured vertically in the source. The XL stock profile is mirrored. Its bumper and cab-to-bed break still differ from the Ford dimensions at the calibrated scale, so those contours remain approximate.

| Angle | XLT SuperCrew | XL Regular Cab | Lab camera in metres (x, y, z) |
| --- | --- | --- | --- |
| Front three-quarter | [XLT](log/road-pickup/2027/xlt-front.jpg) | [XL](log/road-pickup/2027/xl-front.jpg) | (−7.4, 2.75, 9.5) |
| Side with outline | [XLT](log/road-pickup/2027/xlt-side.jpg) | [XL](log/road-pickup/2027/xl-side.jpg) | (−50, 0.97, 0) |
| Rear three-quarter | [XLT](log/road-pickup/2027/xlt-rear.jpg) | [XL](log/road-pickup/2027/xl-rear.jpg) | (−7.5, 3.25, −9.0) |

The three-quarter cameras target (0, 0.93, 0) with a 29° vertical field of view. The side camera targets (0, 0.97, 0) with a 6.5° field of view. The photos are linked references. The published stills contain Lab renders, captions and the traced lines.

## Mesh cost and City integration

| Variant | Close triangles | Traffic triangles | Lab draw calls | Lab shader programs |
| --- | ---: | ---: | ---: | ---: |
| XLT SuperCrew | 3,784 | 1,044 | 8 | 6 |
| XL Regular Cab | 3,706 | 1,014 | 8 | 6 |

Draw calls and programs are totals from the close Lab scene, including the scale sedan and post-processing, for both daylight and night. Each truck is one mesh using the shared vehicle material. The traffic meshes both fit the previous 1,178-triangle pickup target with zero new shader programs.

City High continues to use the original SuperCrew geometry with two colourways. The 2027 traffic swap awaits Lab sign-off. The existing `PICKUP_LENGTH` export remains the 5.893 m SuperCrew footprint. `roadPickupLength(trim)` returns the standalone body's length. `roadPickupGeometry({ trim: 'xl' })` builds the 5.794 m Regular Cab. Calls passing `alt` keep the original SuperCrew shell and select its second colourway through the existing `aAlt` attribute. Pickups are 13% of passenger slots, with roughly one quarter drawn in the work colourway. A future mixed fleet needs a separate instance batch for the XL body and its shorter spacing and headlight offset. The Lab ships with a web rebuild.
