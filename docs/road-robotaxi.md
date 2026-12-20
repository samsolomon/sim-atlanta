# I-PACE robotaxi in the Model Lab

[Front three-quarter, day](log/robotaxi-ipace/front-day.jpg) · [Side trace, day](log/robotaxi-ipace/side-day.jpg) · [Rear three-quarter, day](log/robotaxi-ipace/rear-day.jpg) · [Front three-quarter, night](log/robotaxi-ipace/front-night.jpg) · [Rear three-quarter, night](log/robotaxi-ipace/rear-night.jpg) · [Side trace, night](log/robotaxi-ipace/side-night.jpg)

Open `/models.html?v=robotaxi` or `/?view=models&v=robotaxi`. White is the default. The Low detail button previews the City-target mesh.

## Reference car and dimensions

The reference is the **2021 Jaguar I-PACE X590 EV400 AWD with the fifth-generation fleet sensor package**. The Petersen Museum documents this exact model year and robotaxi configuration. The fleet guide cover identifies the factory responder material as X590 2021MY and supplies the profile. The 2021 body carries over the original generation's exterior proportions. The individual street photos do not identify the VIN or retail trim. They corroborate the same-generation fleet hardware, so the documented fleet configuration is the trim reference. [Petersen fleet exhibit](https://petersen.org/pages/petersen-vehicle/2021-jaguar-i-pace) · [Fleet emergency guide, cover](https://assets.ctfassets.net/e6t5diu0txbw/7ckbCH7e2hw3zhYDdaFkPU/1b3eec3299bddbd05815b591cd59727f/General_Copy_of_Jaguar_I-PACE_Emergency_response_guide_and_law_enforcement_interaction_protocol_.pdf#page=1)

| Dimension | Van export | I-PACE export |
| --- | ---: | ---: |
| Body length · `TAXI_LENGTH` | 4.688 m | 4.682 m |
| Body width excluding mirrors and fleet equipment · `TAXI_WIDTH` | 1.995 m | 1.895 m |
| Body roof height · `TAXI_HEIGHT` | 1.755 m | 1.565 m |
| Wheelbase · `TAXI_WHEELBASE` | 3.008 m | 2.990 m |
| Estimated lidar top · `TAXI_POD_HEIGHT` | 1.902 m | 2.020 m |
| Model undertray clearance · `TAXI_CLEARANCE` | .165 m | .165 m |
| Estimated tyre diameter · `TAXI_TYRE_DIAMETER` | .738 m | .750 m |

Jaguar gives length, roof height and wheelbase. The width uses the body measurement. Jaguar reports 2.011 m with folded mirrors and 2.139 m with open mirrors. The Lab shell spans about 2.034 m at the generic mirrors, and the front sensor extends about 87 mm beyond the nominal bumper face. The 28 mm arch-crown gap, pod heights, mounts and bumper sensor dimensions are model estimates. [Jaguar MY2021 press kit, p. 27](https://jlrnewsroom.media/wp-content/uploads/2020/06/Jaguar_I-PACE_21MY_Interactive_PDF_PressKit_23.06.20.pdf#page=27) · [MY2021 body width](https://www.carexpert.com.au/jaguar/i-pace/2021-hse-suv-4x4-electric-jowo8fss20210401)

## Photo comparison

- The cover profile gives the hood break, glass rake and short liftgate overhang. The cyan trace aligns the axles and ground by uniform scale and mirrors the photo for the Lab camera. The photo underlay is local only. [Fleet guide](https://assets.ctfassets.net/e6t5diu0txbw/7ckbCH7e2hw3zhYDdaFkPU/1b3eec3299bddbd05815b591cd59727f/General_Copy_of_Jaguar_I-PACE_Emergency_response_guide_and_law_enforcement_interaction_protocol_.pdf#page=1)
- Daytime fleet views establish the white paint, dark wheels, raised sensor rails, bumper hardware and rear lamp separation. [Fifth-generation fleet launch imagery](https://waymo.com/blog/2020/03/designing-5th-generation-waymo-driver/) · [Daytime side and front](https://commons.wikimedia.org/wiki/File:Jaguar_I-Pace_(Waymo)_on_Westwood_Boulevard_(2024).jpg) · [Rear three-quarter](https://commons.wikimedia.org/wiki/File:Waymo_Jaguar_I-Pace_-_Rear_Quarter_View_01.jpg)
- The nighttime reference shows the red rear signature and a bright branded roof display. The Lab uses slim steady red and white road lamps and a passive dark optical band. The front lamp proportions come from daytime imagery, with approximate brightness in the Lab. [Night street photo](https://commons.wikimedia.org/wiki/File:Waymo_Jaguar_at_night.jpg) · [Atlanta fleet context](https://www.axios.com/local/atlanta/2025/12/11/atlanta-self-driving-waymo-uber-ride-experience)

Every pair uses the same camera on each revision. All cameras target `(0, .88, 0)` with a 32° vertical field of view. Camera positions are printed below the stills.

## Rendering and livery

| Mesh | Triangles | Lab calls | Lab shader programs |
| --- | ---: | ---: | ---: |
| Previous van | 2,854 | 6 | 6 |
| I-PACE High in #1178 | 2,626 | 6 | 6 |
| I-PACE High after panel and glazing cleanup | 2,374 | 6 | 6 |
| I-PACE Low | 376 | 6 | 6 |

The revised High mesh uses a single painted flank around the arches, a recessed glass strip and one B-pillar integrated with the surround. [Daylight comparison](log/robotaxi-lab-cleanup/front-day.jpg) · [Side at 2×](log/robotaxi-lab-cleanup/side-detail.jpg) · [Front at 2×](log/robotaxi-lab-cleanup/front-detail.jpg)

Both tiers use the existing vehicle material and one indexed mesh. The spinning lidar housing and optical band are represented as static geometry. All export names and the paint-first call are preserved. The City integration worker can opt in with `roadRobotaxiGeometry(paint, { near: false })`. The Lab changes here require a web rebuild.

The painted door sides are unmarked. A future approved livery can project a decal onto kind 0 side faces in local `(z, y)` coordinates within approximately `z = [-1.0, .90]` and `y = [.46, .85]`, using the sign of `x` to orient it. The geometry stays the same for an instance-selected colour or projected texture layer.
