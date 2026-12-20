# Electric crossover study

## 2026 Premium AWD three-view study

[Day and night beside the hand trace](log/model-y-premium/chin-trace.jpg) · Open `/?view=models&v=modelYPremium` for the current Lab mesh.

### Lower nose and factory tyres

[Front three-quarter](log/model-y-premium/chin-front.jpg) · [Side](log/model-y-premium/chin-side.jpg) · [Face](log/model-y-premium/chin-face.jpg) · [City candidate at 150 m](log/model-y-premium/chin-city.png) · [Hand trace](log/model-y-premium/chin-trace.jpg)

These day and night pairs compare d148525b1 with the current study. The light strip, crease and low beams hold their positions. The lower lip centre moved back 109 mm and up 53 mm. The undertray rises behind it. These offsets are visual estimates.

The [US Model Y manual, Wheels and Tires](https://www.tesla.com/ownersmanual/modely/en_us/GUID-FDDB10EF-FFA9-46EB-B8CC-03614AE92B6B.html) lists 255/45R19 front and rear for the standard five-seat 19-inch fitment. The calculated unloaded diameter is 19 × 25.4 + 2 × 255 × 0.45 = 712.1 mm. Both meshes use that diameter and 255 mm width. The Lab opening keeps its front and rear endpoints and uses a shallower arc with an estimated 20 mm above the tread. The Lab overhangs, 4.790 m length and 2.890 m wheelbase are unchanged.

The 400-triangle candidate turns more of the existing corner lenses toward the overhead camera. The 22° Lab camera at 150 m shows white front and red rear pixels alongside a traffic sedan for scale. The magnified row repeats the night crops at 4×. No model was added to City traffic.

### Previous lamp corners and lower intake

[Front three-quarter](log/model-y-premium/corner-front.jpg) · [Side](log/model-y-premium/corner-side.jpg) · [Face](log/model-y-premium/corner-face.jpg) · [150 m overhead](log/model-y-premium/corner-city.png)

The first three sheets compare 2a0821b84 with the current Lab car in daylight and at night. The fourth puts the Lab and the independent City candidate under the same 22° overhead camera in the Lab. Neither mesh was added to traffic.

The outer lamp point moved 62 mm back and 33 mm outboard. Its longitudinal distance to the leading edge of the wheel opening is now 45 mm, down from 107 mm. The lower corner turns forward under it. Two thin slats and a lighter lip separate the intake from the undertray in daylight. These details are unlit at night. The model keeps the earlier shoulder, glass and axle positions.

### Shoulder and wheel position

The short curve from lamp to wheel opening is a bumper joint. The Lab model omits it. The long shoulder rises from the lamp, passes above the opening and rolls into the door under the mirror. At the front axle the fender crowns stand 52 mm above the middle of the hood. Shared normals carry the highlight across the wheel. The crease across the nose still breaks at the light bar.

In the [2025 refreshed AWD side photo](https://www.wheels-alive.co.uk/wp-content/uploads/2025/06/Tesla-Model-Y-2025-AWD-FD-ext-profile-copy-2.jpg), the bumpers span x = 99 to 1035 and the front hub sits at x ≈ 889 in a 1100 px image. Scaling 146 of 936 px to 4.790 m gives an estimated 0.747 m front overhang. Holding the 2.890 m wheelbase leaves 1.153 m behind the rear axle. Perspective affects that estimate. This Lab fit moves both axles forward 142 mm from the manual dimensions retained by the independent 400-triangle City candidate.

The drawing follows the supplied close three-quarter view. Both renders use an estimated 34.12° yaw, 5.55° elevation and 9.174 m distance to (0, 0.680, 0.511) m, with a 13.275° vertical field of view. Crop 1532 × 996 at (560, 380) from 2844 × 1518. The dashed guides follow the render separately. The lamp still ends slightly farther left and the model rim sits a little higher in the frame. The Lab uses 3,966 triangles, six calls and six programs.

### Earlier fender crease study (superseded)

The painted edge continues about 0.39 m back from each light tip into the upper front wheel opening. Separate normals along that edge let the hood catch light while the side turns away. The lower bumper wraps into the fender below the lamp slots. The sweep and corner radii are estimated from the [nose study](log/model-y-premium/nose-outline.svg). The lamps still stop at their original tips.

| Against 8ba3a7e | Day | Night |
| --- | --- | --- |
| Front three-quarter | [Day](log/model-y-premium/fender-front-day.jpg) | [Night](log/model-y-premium/fender-front-night.jpg) |
| Nose at 2× | [Day](log/model-y-premium/fender-detail-day.jpg) | [Night](log/model-y-premium/fender-detail-night.jpg) |
| Side | [Day](log/model-y-premium/fender-side-day.jpg) | [Night](log/model-y-premium/fender-side-night.jpg) |
| Wheel opening at 2× | [Day](log/model-y-premium/fender-arch-day.jpg) | [Night](log/model-y-premium/fender-arch-night.jpg) |

The detail cameras use the same headings as the full views, targeting (0, 0.677, 1.8) with a 13° vertical field of view or a 2.8 m orthographic width. The Lab still uses 3,998 triangles and six calls with six programs. The 400-triangle City candidate is unchanged.

### Front and glass revision

The [nose drawing](log/model-y-premium/nose-outline.svg) follows a supplied daylight photograph of the refreshed body from a lower three-quarter angle. It records the relationship between the curved hood, the pointed ends of the strip, the dark low-beam slots and the angled intake. The photo date is unverified. The drawing is a perspective study. The orthographic overlays below still use the calibrated facelift drawings.

The hood ends at a shared edge with the light strip. Separate normals keep the hood slope out of the nearly vertical face. The central crease sits at an estimated 0.759 m. The tips rise 86 mm and sweep back 340 mm. The dark slots, 1.266 m intake width at its base and 12 mm side-glass inset at the sill are estimates. The door panels have handles and no gap lines.

The previous door blotch disappeared when we switched off shadow reception in a matched test. The Premium mesh still casts onto the floor but no longer receives shadows in the Lab. A continuous door surface also removes the faint vertical change in shading at the wheel opening. The result uses 3,998 triangles, six draw calls and six programs. The separate 400-triangle candidate is unchanged.

| Against 976034d | Day | Night |
| --- | --- | --- |
| Front three-quarter with nose sketch | [Day](log/model-y-premium/nose-front-day.jpg) | [Night](log/model-y-premium/nose-front-night.jpg) |
| Front outline | [Day](log/model-y-premium/nose-face-day.jpg) | [Night](log/model-y-premium/nose-face-night.jpg) |
| Side outline | [Day](log/model-y-premium/nose-side-day.jpg) | [Night](log/model-y-premium/nose-side-night.jpg) |
| Glass and door detail at 2× | [Day](log/model-y-premium/nose-detail-day.jpg) | [Night](log/model-y-premium/nose-detail-night.jpg) |

### Initial three-view study

[Front three-quarter comparison](log/model-y-premium/front-day.jpg) · Open `/?view=models&v=modelYPremium` for this study. The earlier `modelYLike` remains available with the same six paint choices. Neither selection changes traffic.

The reference is the **2026 Tesla Model Y Premium AWD** with the refreshed nose, panoramic glass, white front strip and indirect red rear lamp. There is no model-year marking on the car. I used the [2025 AWD profile photograph](https://www.wheels-alive.co.uk/wp-content/uploads/2025/06/Tesla-Model-Y-2025-AWD-FD-ext-profile-copy-2.jpg) and [January 2025 launch images, page 13](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13) of this same refresh. The front photo separates the thin white strip from the low beam housings. The low-light rear view shows a broader band of red beneath the lip. The shared vehicle material approximates that wash with an emissive strip. Brightness and spread are estimates.

I drew the mint outlines by hand from the [2025 facelift orthographic preview](https://getoutlines.com/vector-drawings/32542/2025-tesla-model-y-drawings). Each projection scales independently on both axes to the [US Premium manual dimensions](https://www.tesla.com/ownersmanual/modely/en_us/GUID-1E76B638-7B12-4D9A-8767-94B7F1E92A0E.html). The side spans 4.790 × 1.624 m, front 1.920 × 1.624 m and plan 4.790 × 1.920 m. Width excludes mirrors. The preview's axle spacing scales to about 3.01 m. I moved each wheel and its arch together in the trace to match the published 2.890 m wheelbase and 0.889 m front overhang. The mesh stayed fixed. The rear arch and tyre share the same centre at z = −1.384 m, with 50 mm radial clearance at the crown. The upper hatch also extends slightly beyond the trace.

Ten body sections control the plan taper and ten crown stations shape the arc. The estimated 1.214 m glass roof width at the peak shrinks toward the tail above 1.920 m rear shoulders. I exaggerated that step and the waist between the axles for the overhead view. Other estimates include window boundaries, wheel design, arch lips, lamp and mirror positions, and ducktail depth.

| Matched Lab cameras | Day | Night |
| --- | --- | --- |
| Front three-quarter | [Day](log/model-y-premium/front-day.jpg) | [Night](log/model-y-premium/front-night.jpg) |
| Rear three-quarter | [Day](log/model-y-premium/rear-day.jpg) | [Night](log/model-y-premium/rear-night.jpg) |
| Side outline | [Day](log/model-y-premium/side-day.jpg) | [Night](log/model-y-premium/side-night.jpg) |
| Front outline | [Day](log/model-y-premium/face-day.jpg) | [Night](log/model-y-premium/face-night.jpg) |
| Plan outline | [Day](log/model-y-premium/plan-day.jpg) | [Night](log/model-y-premium/plan-night.jpg) |
| City camera height | [Day](log/model-y-premium/city-day.jpg) | [Night](log/model-y-premium/city-night.jpg) |

Silver Lab meshes share a target at (0, 0.812, 0). Perspective cameras use (6, 2.63, 7) and (−6, 2.86, −7) at 26°. The orthographic views look along +x, −z and −y respectively. The last pair crops a 973 × 697 Lab frame at City's 150 m minimum orbit and 22° vertical field of view. The car spans about 58 pixels. From directly overhead at night the bars are largely hidden.

The 3,826-triangle Lab mesh kept six calls and six programs in desktop Chrome, matching the fallback. The separate 400-triangle City candidate omits the arch cutouts, mirror housings, spokes, pulls and lower lamp units. It exports one indexed geometry and has no traffic caller.

### Wheelbase and overhead comparison against 2d6345d

The side pair shows the reference correction. The three-quarter pairs check that the close-up model stayed unchanged. For the overhead crops I loaded the actual 400-triangle candidate and the traffic sedan separately in the Lab, using the same silver paint, lighting and 150 m camera. Front is left. The candidate uses 155 mm painted roof rails and 180 mm headers. The outer lens surfaces turn upward to show white and red points from above. These are distance-specific estimates. Fewer bumper and roof samples paid for the extra faces.

| View | Day | Night |
| --- | --- | --- |
| Front three-quarter | [Day](log/model-y-premium/fit-front-day.jpg) | [Night](log/model-y-premium/fit-front-night.jpg) |
| Rear three-quarter | [Day](log/model-y-premium/fit-rear-day.jpg) | [Night](log/model-y-premium/fit-rear-night.jpg) |
| Side trace | [Day](log/model-y-premium/fit-side-day.jpg) | [Night](log/model-y-premium/fit-side-night.jpg) |
| Candidate and traffic sedan | [Day](log/model-y-premium/fit-city-day.png) | [Night](log/model-y-premium/fit-city-night.png) |

## Earlier Lab model

Open the Model Lab at `/?view=models&v=modelYLike` or `/models.html?v=modelYLike`. The reference is the **2026 Tesla Model Y Premium AWD, refreshed body**, with the full-width front and rear lights. Tesla does not display a model-year badge. The U.S. review of the 2026 refreshed Long Range AWD shows the same body. The side trace and front and rear night references come from 2025 photos of the same refresh. [2026 AWD road test and photos](https://www.caranddriver.com/reviews/a65562450/2026-tesla-model-y-long-range-awd-test/) · [Tesla’s refresh description](https://www.tesla.com/learn/introducing-new-model-y)

The Lab offers silver, dark grey, white, blue, red and black interpretations of production paints.

## Compare the angles

The silver three-quarter Lab renders use a 32° vertical field of view aimed at `(0, 0.77, 0)`. Coordinates are in metres with +z forward. Each pair uses the same camera and lighting. The front and rear camera positions also match between daylight and full night.

| Angle | Before and after | Photo reference | Camera (x, y, z) |
| --- | --- | --- | --- |
| Front three-quarter, day | [Still](log/model-y-pass2/front-day.jpg) | [2026 AWD road test](https://www.caranddriver.com/reviews/a65562450/2026-tesla-model-y-long-range-awd-test/) | `(6.7, 2.38, 7.1)` |
| Rear three-quarter, day | [Still](log/model-y-pass2/rear-day.jpg) | [2025 refreshed body, Damian B Oh](https://commons.wikimedia.org/wiki/File:Tesla_Model_Y_Juniper_Stealth_Grey_(7).jpg) | `(-9, 2.7, -5)` |
| Front three-quarter, night | [Still](log/model-y-pass2/front-night.jpg) | [2025 launch photo, Driving Vision News](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13) | `(6.7, 2.38, 7.1)` |
| Rear three-quarter, night | [Still](log/model-y-pass2/rear-night.jpg) | [2025 launch photo, Driving Vision News](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13) | `(-9, 2.7, -5)` |
| Side, day | [Still with traced outline](log/model-y-pass2/side-day.jpg) | [2025 refreshed AWD road test, Wheels Alive](https://www.wheels-alive.co.uk/wp-content/uploads/2025/06/Tesla-Model-Y-2025-AWD-FD-ext-profile-copy-2.jpg) | `(-300, 0.77, 0)`, 1.104° field of view |

The side overlay reuses the [hand-traced outline](log/model-y-like/side-outline.svg) from #1168. The nearly orthographic side pair compares the first loft to the revised roof. Scaling the original photo trace by length alone implied a 1.78 m roof. The overlay calibrates the horizontal and vertical axes independently to the published 4.790 m length and 1.624 m height, with tyres on the ground line. That keeps the trace’s relative roof and hatch shape while correcting the overall proportions of the source view.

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

Both mesh variants reach the 1.624 m roof peak near the B-pillar at z = −0.34 m. The revised rear glass falls 0.342 m from there to the 1.282 m hatch crown. The lower window edge and side body belt retain their heights. The raised nose turns down tightly, and deep side glass sits over a full door section. The roof stations, glass openings, nose bevel, approximately 0.36 m tyre radius, arch profiles, mirror and handle locations, and liftgate shape are estimates from the linked views.

The front night image shows a narrow white position bar above separate bumper beam units. The rear shows a broader red wash inside a dark, horizontal recess. The Lab approximates that wash with an emissive surface in the shared vehicle material. Emitter brightness, bar widths and the softened edge of the reflector are estimated from the published images. The night material draws the lamp surfaces without modelling projected road illumination. [Driving Vision News exterior lighting](https://www.drivingvisionnews.com/wp-content/uploads/2025/01/130125_newsletterLighting.pdf#page=13)

## Rendering

The Lab loft uses eight transverse body sections. The sections curve from the hood and shoulder into the door skin and roll inward to the sill. Fine longitudinal samples cut the wheel apertures from the same section profile. The shell shares vertex normals across the painted surface. The arch lip, glazing, and lamps retain hard boundaries. The canopy follows one arc from windshield to liftgate. The lower front opening is a narrow cooling slot under the solid nose.

| Desktop Lab | Model triangles | Total draw calls | Shader programs |
| --- | ---: | ---: | ---: |
| #1168 | 3,080 | 6 | 6 |
| Rounded loft | 3,448 | 6 | 6 |

The optional 372-triangle traffic geometry keeps the eight body stations, a coarser glasshouse, eight-sided tyres and both light bars. It omits the wheel cutouts, mirrors, pulls, spokes, and separate low-beam housings. It uses one indexed mesh with the existing instanced vehicle attributes. This PR registers the crossover only in the Model Lab.
