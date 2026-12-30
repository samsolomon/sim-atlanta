# Street grades and building footprints along the Buckhead strip

[Side view](../log/strip-mask/day-side.webp) · [After dark](../log/strip-mask/night-side.webp) · [Wide view](../log/strip-mask/day-whole.webp) · [Wide at night](../log/strip-mask/night-whole.webp)

## The office behind the hall

The position and angle in [the station photograph](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_MARTA.jpg) line up with the western 15-level office at Uptown Towers, 575 Morosgo Drive NE. Compare the glazed corners above red-brown piers in [the other street view](https://atlanta.urbanize.city/post/uptown-atl-rise-baking-company-tucker-lab-new-lease). [The mapped complex](https://www.openstreetmap.org/way/268603112) contains [the west part](https://www.openstreetmap.org/way/1287415997) and [its twin](https://www.openstreetmap.org/way/1287415998). The western part centres near (2094, -7695). Their approximate axis-aligned bounds measure 46 × 79 and 47 × 80 m. The separate 33.4 m mass north of them is another building.

The original Overture parent has a single height of 22.27 m. A 70 m² intersection removed all 9,938 m², including both towers. The two part records have floor counts but lack heights. The existing Georgia 3DEP B2 points put both main roofs near 328 m NAVD88, roughly 62–63 m above the street. We used those planes and the 283.2 m connector and omitted the small rooftop structures at 334–335 m. Facade treatment uses the existing generic strip finishes. [The night reference](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_at_night.jpg) shows colour on the station glazing. It does not establish a tower lighting pattern. The tower windows remain illustrative. No source photos ship.

[From the open platforms](../log/strip-mask/day-cut.webp) · [Night](../log/strip-mask/night-cut.webp) · [Plaza](../log/strip-mask/day-hall.webp) · [Night](../log/strip-mask/night-hall.webp)

## Ground

A reservation for the construction site extended the 259.7 m floor across both sidewalks. At 90 m north of the station centre the B2 ground returns sit at 264.8 and 265.3 m on the two sides. The street profile interpolates those samples longitudinally on the original 5 m grid, then feathers into unchanged ground. The platform reservation still protects both approaches. Only the space between the walls needs the low floor. Measurements are estimates between samples.

## Street paint

[Daylight paint comparison, High and Low](../log/strip-mask/paint-review.webp) shows the same street geometry before and after correcting the paint. The twelve original plates remain the mask comparison. At 14:04 EST on 8 January 2027, compare `2035,-7640,115,58,228` and `2030,-7615,30,55,540` against main `5df68244c` and the original cut `9040f8d91`. The road narrowed along the plaza, especially at the junction opposite the centre planting bed. Changing only the texture coordinates in the browser reproduced the difference on both sides. At 150 m on both tiers, `2035,-7640,115,58,150` shows the junction meeting the plaza edge again and `2020,-7550,12,65,150` shows straighter road edges beside the platforms.

On sharp leaf `0/40/30`, 356 vertices moved. The largest horizontal mismatch was 3.15 m. Beyond 22 m from the centre line the west and east maxima were 3.125 and 3.075 m. The U coordinate now follows the slide to the nearest whole board metre. Both tiers measured at most 0.5 m overall, 0.45 m west and 0.475 m east beyond 22 m. These are vertex errors. The blur of the painted boundary also depends on texture resolution. No geometry, packet or allocation changed in this correction.

## Building decisions

Compare each source polygon with the union of the civil reservations so two overlapping reservations count only once. Drop when at least half lies inside. Keep shallow contacts that miss the two-metre inset. Otherwise subtract the union and preserve the original owner for every remainder. The one-ring packet represents courtyards by splitting through their interiors. Split pieces use the lowest sampled perimeter elevation to seat their walls. The old obstacle list still keeps trees and parking off building sites.

The local bake emits civil-buildings.json with full IDs, owner, masks, area, overlap, retained area and piece count. The table uses ID prefixes, source polygon centroids in metres and union area before rounding. Decisions describe the inferred rail and road clearances. A dropped footprint has no generic extrusion. The rows do not claim a surveyed demolition or a replacement model.

One local bake recovered 77,420.3 m² of the 124,405.7 m² previously excluded. It kept one, clipped twelve and dropped twenty-four polygons from 23 source IDs. Two Resurgens Plaza polygons share ID prefix `bd4d183d` and differ in area (767.57 and 692.61 m²). Garson City Garage used to lose 4,154 m² to just 2.08 m² of contact.

| Building or part | Source ID prefix | Centre x, z | Area m² | Inside m² | Result | Reservations |
| --- | --- | --- | ---: | ---: | --- | --- |
| train_station | 0290f672 | 2094, -10680 | 515.55 | 515.55 | Drop (100.0% inside) | Guideway corridor, Buckhead platform, Buckhead cover0, Buckhead cover5, Buckhead openings, Buckhead median |
| commercial | 7a247b4f | 2123, -10474 | 7,120.93 | 106.61 | clip | Buckhead concourse |
| parking | 40788c64 | 2042, -7900 | 12,342.96 | 455.65 | clip | Lindbergh Center uptown, Lindbergh Center cut |
| Uptown Towers | f1b2ab00 | 2129, -7684 | 9,937.67 | 70.26 | clip | Lindbergh Center platform, Lindbergh Center cut |
| Lindbergh Station | a3a88a9c | 2102, -7557 | 8,895.76 | 307.78 | clip | Lindbergh Center concourse |
| Avana on Main Apartments | dc42d2d8 | 1944, -7708 | 8,278.63 | 204.64 | clip | Lindbergh Center platform, Lindbergh Center concourse |
| Avana on Main Apartments | 5fed728a | 1930, -7598 | 4,359.28 | 513.05 | clip | Lindbergh Center platform, Lindbergh Center concourse |
| Garson City Garage | 87c79697 | 1951, -7558 | 4,153.96 | 2.08 | keep | Lindbergh Center platform |
| Unnamed | b47b0b09 | 2122, -7806 | 3,588.75 | 208.20 | clip | Lindbergh Center uptown, Lindbergh Center cut |
| train_station | d7741291 | 2039, -7700 | 3,364.71 | 2,780.73 | Drop (82.6% inside) | Guideway corridor, Lindbergh Center platform, Lindbergh Center uptown, Lindbergh Center cut |
| train_station | 30c315dd | 2028, -7598 | 1,856.80 | 1,856.80 | Drop (100.0% inside) | Guideway corridor, Lindbergh Center platform, Lindbergh Center concourse, Lindbergh Center uptown, Lindbergh Center cut |
| Unnamed | f0a9bb3d | 2014, -7714 | 1,155.10 | 52.24 | clip | Lindbergh Center platform, Lindbergh Center cut |
| Unnamed | 2603411e | 2112, -7608 | 1,070.50 | 85.25 | clip | Lindbergh Center concourse |
| Unnamed | e805d949 | 2098, -7856 | 21.59 | 21.59 | Drop (100.0% inside) | Lindbergh Center uptown, Lindbergh Center cut |
| Armour Yard Rail Services Facility | ec07c0b1 | 1840, -6669 | 16,596.59 | 16,596.59 | Drop (100.0% inside) | Armour Yard |
| Unnamed | c00193b5 | 1652, -6668 | 745.98 | 745.98 | Drop (100.0% inside) | Armour Yard |
| Unnamed | cb6c5635 | 1978, -6623 | 480.75 | 480.75 | Drop (100.0% inside) | Armour Yard |
| Unnamed | a23d005c | 2159, -6646 | 327.51 | 327.51 | Drop (100.0% inside) | Armour Yard |
| Unnamed | ba1fc1db | 1676, -6725 | 273.59 | 273.59 | Drop (100.0% inside) | Armour Yard |
| Unnamed | d49b34fa | 1685, -6805 | 261.59 | 261.59 | Drop (100.0% inside) | Armour Yard |
| transportation | 08a38a2d | 1677, -6717 | 156.19 | 156.19 | Drop (100.0% inside) | Armour Yard |
| Unnamed | b73f10e7 | 2109, -6648 | 117.16 | 117.16 | Drop (100.0% inside) | Armour Yard |
| Unnamed | f1fa3258 | 2084, -6649 | 63.10 | 63.10 | Drop (100.0% inside) | Armour Yard |
| Unnamed | 1714cd8d | 1675, -6735 | 20.52 | 20.52 | Drop (100.0% inside) | Armour Yard |
| Unnamed | 6605c9c0 | 1637, -6731 | 19.11 | 19.11 | Drop (100.0% inside) | Armour Yard |
| Unnamed | c5eb5270 | 1669, -6733 | 15.76 | 15.76 | Drop (100.0% inside) | Armour Yard |
| parking | b95efc49 | 2322, -10235 | 11,061.92 | 2,727.73 | clip | Guideway corridor, Buckhead cover2, Buckhead cover3, Buckhead openings, Buckhead median |
| train_station | 4fb86057 | 2201, -10453 | 2,488.13 | 2,488.13 | Drop (100.0% inside) | Guideway corridor, Buckhead platform, Buckhead cover1, Buckhead cover4, Buckhead openings, Buckhead median |
| Atlanta Financial Center, East Tower | f1fa50c0 | 2284, -10320 | 1,916.10 | 895.22 | clip | Guideway corridor, Buckhead cover2, Buckhead cover3, Buckhead openings, Buckhead median |
| retail | f958f94a | 2706, -8644 | 9,508.73 | 319.24 | clip | Guideway corridor, Canterbury Junction split, Canterbury Junction redBridge |
| Unnamed | cbb37a6b | 2639, -8635 | 158.78 | 158.78 | Drop (100.0% inside) | Canterbury Junction split |
| Unnamed | 9a3d5979 | 2218, -6719 | 573.34 | 573.34 | Drop (100.0% inside) | Armour Yard |
| train_station | 276210dc | 3078, -10163 | 6,004.44 | 5,957.03 | Drop (99.2% inside) | Lenox platform, Lenox concourse, Lenox tunnel |
| Resurgens Plaza | 1afb2077 | 3301, -10315 | 3,876.36 | 2,587.53 | Drop (66.8% inside) | Lenox tunnel, Lenox eastPortal |
| Unnamed | 43f85062 | 3242, -10267 | 1,617.68 | 1,462.98 | Drop (90.4% inside) | Lenox platform, Lenox tunnel |
| Resurgens Plaza | bd4d183d | 3266, -10292 | 767.57 | 497.60 | Drop (64.8% inside) | Lenox tunnel, Lenox eastPortal |
| Resurgens Plaza | bd4d183d | 3266, -10292 | 692.61 | 475.60 | Drop (68.7% inside) | Lenox tunnel |

## Packet price

The opt-in packet changed from `48d55bd2` to `3118dae6` with the same `ac1b43dd` look. Compare all 36 rows. These are conservative static increments before deleting any false banks. Charge two copies of packet bytes for CPU and GPU, plus a separate allowance for the base64 staging data. Sum each column independently. The worst leaves for bytes and for triangles can differ.

| Allocation | Triangles | Resident bytes | Extra staging at 5× base64 bytes |
| --- | ---: | ---: | ---: |
| All pinned skyline meshes | 643 | 41,412 | 138,040 |
| Two largest Low detail changes | 828 | 52,776 | 175,920 |
| Four largest High detail changes | 1,049 | 67,580 | 225,260 |
| Low including skyline | 1,471 | 94,188 | 313,960 |
| High including skyline | 1,692 | 108,992 | 363,300 |

The separate 45 m fallback adds 112 triangles and 7,344 resident bytes. It is outside the pinned skyline calculation. No batch was added. The tree counts remain unchanged. Only the sharp and coarse terrain hashes of 0/40/30 changed. The runtime must use the matching pair.

Of 8,304 owned source polygons, the original bake kept 8,267. This bake represents 8,280 as 8,287 single-ring extrusions including the separate tower parts and the split courtyards. Within 320 m of the station, 12 of 49 polygons were absent. Remaining exclusions and the contacting reservations are listed above, including the other 25 across the strip.

## Reproduce

The mask affects only the optional strip. Run the offline strip producer once with the original archive and tile index, stage that paired release, refresh the standard ground bake and rebuild. An old strip pin will fail the North Line terrain check with this code. A normal build keeps the strip off. No API, worker, train or timetable changes.

```sh
# Bake 3 needs fresh world paint for the Lenox feature filter even when the masks match.
.venv/bin/python pipeline/scripts/tile_strip.py "$ARCHIVE" "$TILE_INDEX" "$STRIP_WORLD" --ramp-links
node web/scripts/tiles/strip-bake.mjs "$STRIP_WORLD" "$I285_STRIP"
.venv/bin/python pipeline/scripts/tile_strip_audit.py "$I285_STRIP" "$TILE_INDEX"
STRIP_WORLD="$STRIP_WORLD" I285_STRIP="$I285_STRIP" TILE_INDEX="$TILE_INDEX" \
  .venv/bin/python -m unittest discover -s pipeline/scripts -p test_tile_strip.py
pnpm data:bake
node tools/strip-assets.mjs "$LOOK" "$I285_STRIP" web/public/data "$CITY_STRIP_ROOT" > "$PIN"
cp "$PIN" "$CITY_STRIP_ROOT/pin.json"
# Overlay the opening roads and write road-pin.json. See opening-road-core.md for seating and repinning.
ML=pipeline/prototypes/ga400/mainline.json.gz
.venv/bin/python pipeline/scripts/strip_road.py "$CITY_STRIP_ROOT" "$ML" "$ML" "$STRIP_WORLD"
node web/scripts/tiles/north-clearance.mjs "$CITY_STRIP_ROOT"
CHECK_STRIP_OFF=1 pnpm build
```

## Studio observations

The street profile at local u = -90 m now samples 264.83 m west and 265.30 m east on the two shoulders (-22 m and +23 m), with the floor still at 259.7 m. Inside the two six-metre aprons, a 5 m grid facet can reach 5.97 m across the rotated wall. Moving only its height left a serrated sidewalk or ground over the platform. The sharp mesh now compresses those facets horizontally under the aprons after validating the source grid. The sampler uses the resulting diagonals. A regression checks their centroids against the actual rendered surface. The coarse surface retains the original topology. Checking 516 bed faces at 18,838 sharp and 3,364 coarse intersection vertices leaves at least 130 and 137 mm respectively.

The west tower extrusion starts at 260.05 m at its lowest edge and rises 67.95 m. The east starts at 267.53 m and rises 60.47 m. These include buried wall sections, unlike the common roof elevation relative to street level. The old [east camera](../log/strip-mask/day-east.webp) now looks directly into the western tower, which also hides the portal [at night](../log/strip-mask/night-east.webp). The wider view shows both towers and the station. [Garson approach by day](../log/strip-mask/day-gap.webp) and [at night](../log/strip-mask/night-gap.webp) show the 2,400 m view.

The comparisons use the original station study and new mask at the same targets, bearings, tilts and distances at both tiers. The clock is held at 14:04 or 21:11 EST on 8 January 2027. The station's subsequent lamp changes are also present in the new views. Use City cameras `2035,-7640,115,58,228` for the side, `2020,-7550,12,65,150` for the platform and `2030,-7615,30,55,540` for the whole station.

| Admission peak over spring and December | Bytes | Triangles | Draws | Programs |
| --- | ---: | ---: | ---: | ---: |
| Low R16 | 99,415,032 | 1,466,010 | 220 | 83 |
| Low S1/S2 | 92,661,161 | 1,471,643 | 199 | 82 |
| High R16 | 193,108,216 | 2,394,761 | 220 | 98 |
| High S1/S2 | 178,395,557 | 1,806,430 | 162 | 97 |

The pinned increment here is 643 triangles and 41,452 bytes including the index change. The old sloping bank is gone, saving 12 drawn triangles. The track reservation is unchanged. No extra programs, textures or draws were reserved. Keep the existing 2 MiB construction reserve and all limits.
