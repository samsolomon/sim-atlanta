# Civic Center station · release 51 · 2026-12-14

The civic-center-heights worker owns this follow-up to #981. Coordinator review
and merge approval come next. Release needs the normal `pnpm data:bake`, web
rebuild and redeploy. No source data, IDs, timetable, rolling stock or rail
grades change here.

## References and estimates

The [freeway view](https://commons.wikimedia.org/wiki/File:MARTACivicCenterStation.JPG)
shows a projecting concrete belt between two recessed ribbons, thick end walls,
a shallow barrel skylight and square supports. The [entrance from below](https://s3-media0.fl.yelpcdn.com/bphoto/-Y2tR-NW6HQXInCYnb9OYQ/l.jpg)
shows the ribbed soffit, repeated lamps and the opposite frontage. The
[street at night](https://s3-media0.fl.yelpcdn.com/bphoto/G5n72xqITKWFKS7yUjMYWg/l.jpg)
shows cool white light under the entrance fascia and triangular framing against
the sky. Platform lighting, lamp spacing and intensity are estimated. No
freeway-side night photograph was available. The model omits operator logos.

USGS 3DEP GA_Statewide_B2_2018 roof returns cluster around 312 m NAVD88.
The staggered 100 m west and 92 m east halls, 7.1 m vault widths, mullions,
stair enclosures, 302.54 m platform tops, girders and nine 1.6 m square shafts
are estimates. The [estimated 301 m track bed and tunnel ramps](../data-model.md#physical-track-in-streamed-rows)
are unchanged. The structure uses the shared transport batch and library
palette. Night strips use the existing double-sided Lambert program.
