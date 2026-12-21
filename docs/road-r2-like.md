# R2-like electric SUV study

Open `/?view=models&v=r2Like` or `/models.html?v=r2Like` to see the SUV in six generic production-style paints. The flat roof, upright rear glass, broad painted rear pillar and squared wheel openings distinguish it from the fastback crossover. The studio model has folded mirrors and a clean hood and tailgate.

## Dimensions

The reference is the **2027 Rivian R2 Performance AWD with Launch Package**, the production launch configuration introduced in June 2026. Rivian identifies Performance AWD in its model-year 2027 certification application. The Canadian dimensions table gives one set of figures for the R2 lineup, which matches all five nominal Lab dimensions. Performance with Launch Package is the reference because it was the first production configuration. The model is unbranded in the scene. [Rivian launch announcement](https://rivian.com/stories/r2-launch-june-9-2026) · [Rivian model-year certification filing](https://dis.epa.gov/otaqpub/display_file.jsp?docid=66185&flag=1#page=3) · [Rivian R2 dimensions](https://rivian.com/en-CA/r2)

| Dimension | Rivian table | Lab geometry | Lab minus Rivian |
| --- | ---: | ---: | ---: |
| Length | 4,722 mm | 4,722 mm body, about 4,745 mm over lamps and bumper details | 0 mm body, about +23 mm overall |
| Width with mirrors folded | 1,985 mm | 1,985 mm | 0 mm |
| Height | 1,700 mm | 1,700 mm | 0 mm |
| Wheelbase | 2,935 mm | 2,935 mm | 0 mm |
| Ground clearance | 245 mm | 245 mm at the undertray | 0 mm |

Rivian's FAQ on the same page gives 1,984 mm for folded-mirror width and 2,936 mm for wheelbase. Against those figures, the Lab is 1 mm wider with a 1 mm shorter wheelbase. The dimensions table is the comparison baseline above. Rivian also quotes an 813 mm overall tyre diameter. [Rivian R2 specifications and FAQ](https://rivian.com/en-CA/r2)

The front and rear overhang split, hood and roof shoulder curves, glass lines, folded mirror shape, wheel-opening profile, wheel cover and lamp dimensions are estimates from the exterior references. The linked factory and dusk photos show preproduction vehicles from the same generation.

## Compare the angles

Camera positions are in metres, with +z forward. All stills use a 32° vertical field of view and target `(0, 0.85, 0)`. The cyan line in the side JPG traces the source image's silhouette. It is aligned approximately by vehicle length and tyre contact height. The JPG contains the Lab render and the drawn outline.

| Angle | Lab still | Photo reference | Camera |
| --- | --- | --- | --- |
| Front three-quarter, day | [Lab](log/r2-like/front-day.jpg) | [Rivian studio front, via ArenaEV](https://st.arenaev.com/specs/rivian/rivian-r2-front-1.jpg) | `(6.7, 2.38, 7.1)` |
| Side with outline, day | [Lab](log/r2-like/side-day.jpg) | [Rivian studio profile, via ArenaEV](https://st.arenaev.com/specs/rivian/rivian-r2-side-1.jpg) | `(10.8, 1.15, 0)` |
| Rear three-quarter, day | [Lab](log/r2-like/rear-day.jpg) | [Rivian rear three-quarter, via ArenaEV](https://st.arenaev.com/specs/rivian/rivian-r2-rear-1.jpg) | `(-6.4, 4.25, -8.3)` |
| Front, Lab night | [Lab](log/r2-like/front-night.jpg) | [Rivian factory photo with lamps on, page 4](https://downloads.ctfassets.net/2md5qhoeajym/6CvaebM11eIcny5hYQ4WUv/6036559046fc7f37552792ad60a0dc5e/EX_-_99.2_4Q25_Shareholder_Letter_web_quality.pdf#page=4) | `(2.4, 1.8, 10)` |
| Rear, Lab night | [Lab](log/r2-like/rear-night.jpg) | [Prototype at dusk, Rivian Forums](https://www.rivianforums.com/forum/threads/r2-tail-lights-brake-light-rear-light-bar-lit-up-on-prototype-photos.52677/) | `(8.2, 2.6, -7)` |

The factory photo shows the full-width front bar and bright vertical stadium lamps. The model uses pale rings around dark inner units and a pale horizontal bar. The rear reference shows a narrow red bar wrapping into wider end segments, with additional brake lights active on the prototype. The Lab models the steady rear bar and its widened ends. Matched production night photography was unavailable for this comparison. Lamp brightness, reflector finish and the light spread are estimates. The Lab lights the lamp faces through the shared vehicle shader.

## Rendering

The model is a single indexed mesh. The clipped door surfaces and inner wheel housings keep the arch cuts from twisting the panel or showing the background. At the desktop Lab viewport the 3,020-triangle SUV rendered in six total draw calls using six shader programs.
