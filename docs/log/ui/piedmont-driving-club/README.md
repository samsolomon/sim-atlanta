# Piedmont Driving Club clubhouse

Ported 2026-12-06 from the archived `study/piedmont-driving-club` (`0e1226cb`) onto main `854635989`. The model replaces `osm:relation:3006786` on `midtown-upper`: a mapped outer shell of about 6,490 m² around an open courtyard of about 617 m², street arrival beside the Piedmont Avenue loop near `(1318, -3784)`. [Club directions](https://drivingclub.clubhouseonline-e3.com/Directions)

What the study settled: twelve convex wing pieces each get an exact hip roof on one shared 4.9 m ridge rise, overlapping so the valleys form (wide masses keep a pale flat cap at ridge height, as the aerial's membrane roofs); a faceted rotunda dome; four granite chimneys; a granite ashlar base band and veranda plinth (`surfaces.graniteAshlar()`, from the Ansley PR); and a small square street portico kept inside the footprint allowance. Eaves are estimated at 6.85 m above entry grade and the main ridge at about 11.75 m. Chimney positions are estimated from the 1938 photograph (no current rooftop photograph was found).

## References (linked, not committed)

Re-checked 2026-12-06 against the renders.

- **Courtyard, daylight, contractor gallery (March 2019 asset path; capture date unknown).** Cream stucco walls with arched windows, a pale classical colonnade of round white columns, tall glazing, a flat balustraded roof over the colonnade, shingle roofs. The model matches the colour, colonnade and roof family; the balustrade and arched windows are not drawn. [Daylight court](https://newsouthconstruction.com/wp-content/uploads/2019/03/PDC-Exterior-Photos-27.jpg)
- **Park terrace at blue hour (same gallery).** White colonnade with a dark rail, recessed ceiling downlights and warm wall lanterns, lit from within, sky still blue. This is the only night-time evidence. [Blue-hour terrace](https://newsouthconstruction.com/wp-content/uploads/2019/03/PDC-Exterior-Photos-9.jpg) · [37 Frames courtyard views](https://37framesphotographyblog.com/piedmont-driving-club-wedding/)
- **Street arrival, circa 1938.** Stone, chimneys, covered approach and the stepped roof line; historical, so the frozen footprint and the aerial set the current extent. [1938 exterior](https://commons.wikimedia.org/wiki/File:Piedmont_Driving_Club_circa_1938.png)
- **Plan and later additions.** [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) · [Choate + Hertlein](https://sbcharch.com/project/piedmont-driving-club/) · [New South Construction](https://newsouthconstruction.com/project/piedmont-driving-club/)
- **Night lighting recorded:** the terrace's recessed lights and lanterns are drawn (six warm lamps on the veranda); about half of the street and wing windows are lit (illustrative, occupancy 0.45–0.55), on the lamps mesh the windows already use at night emissive 0.6. No photograph shows the street or wing windows at night, and no full-night exterior was found, so that part is a gap and is illustrative.

## Matched renders (before main, after this PR)

Dev build, 1440 × 720, clock `t=2026-11-25T13:30` and `23:30` −05:00, `speed=0.001`, vehicles hidden. Normal `cam=1384,-3810,-43,58,425`; entrance `cam=1317,-3787,103,76,65`; court `cam=1388,-3811,-43,64,140`. Same cameras and clocks on both builds. [review.html](review.html)

## Measurements (production build, base `854635989` → this PR)

Headless Chrome, clock 2026-11-20 14:00 (22:00 night), heap after forced GC.

| View | Calls | Programs | Geometry MB | Heap after GC MB |
| --- | ---: | ---: | ---: | ---: |
| Low, Ansley opener (phone) | 117 → 117 | 81 → 81 | 125.3 → 125.6 | 277 → 278 |
| High, Ansley opener | 178 → 178 | 97 → 97 | 232.6 → 232.8 | 369 → 369 |
| Low, full board | 346 → 347 | 80 → 80 | 114.6 → 114.9 | 278 → 278 |
| High, full board | 439 → 440 | 94 → 94 | 207.1 → 207.4 | 343 → 343 |
| High night, full board | 490 → 491 | 94 → 94 | 207.1 → 207.4 | 343 → 343 |
| Low, Brookwood cam | 67 → 67 | 81 → 81 | 149.1 → 149.3 | 294 → 292 |
| High, Brookwood cam | 94 → 93 | 99 → 99 | 228.1 → 228.3 | 364 → 365 |
| Low, Piedmont cam | 68 → 70 | 81 → 81 | 158.6 → 158.8 | 292 → 293 |
| High, Piedmont cam | 92 → 94 | 96 → 96 | 231.2 → 231.4 | 367 → 367 |

The painted shell (granite, stucco and asphalt-roof surfaces make it a hooked material) draws alone, so the club costs one draw on the full-board frames and two at its own camera; its lamps merge into the neighbours' wall draw. With `?surfaces=off` the counts match the base exactly (428 and 479).
