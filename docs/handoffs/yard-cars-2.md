# Hulsey and moving autoracks, release 45

The yard-kit worker based the changes on main `570723138`, including the Armour Yard lead (#935), Hulsey seam (#939), Boulevard underpass (#940) and far rail (#942). The 37 stationary cars remain illustrative. Their positions and railhead transforms come from the existing siding fixture. Downtown and Brookwood moving consists use the same revised model.

**Paint.** The salmon came from vertex tinting in `carTemplate`: the code warmed vertices below 1.5 m, including the lower corners of a side panel. Interpolation carried that colour up the wall. City now selects brown, grey or silver for an entire autorack side, hashing the siding way and car index or the moving passage slot and consist index. The doors stay dark. The High mesh has physical uprights and screen panels. Low repeats the ribs in local metres in the existing freight shader and fades them below pixel resolution. The pattern allocates zero texture bytes and adds zero side triangles.

**Running gear.** The narrow centre sill and bolster expose eight wheels. The flat deck clears the wheels, with daylight underneath between the trucks. Two off-centre knuckle heads sit at coupler height. Both ends have flush painted bands for the centre closure and outer folding leaves. Adjacent panels share their roof and gable coordinates.

**References.** Paul Hobbs’s daylight roster photographs show pale silver-grey screen panels with brown, maroon and grey framing. The model simplifies those finishes into three unlettered body colours. The end-on bi-level photograph shows a brown folding door and a single projecting knuckle below the deck. INPS’s night comparison shows an unlit rack next to the lit loading demonstration. The model uses scene lighting. The specific paints on the Hulsey cars, seam widths, rib spacing, underframe clearance and wear are estimates. [Daylight autorack photographs, pages 117–118](https://nmra2015.sbcrailway.ca/sites/default/files/clinics/Hobbs_ttx_clinic_2015pdx_web.pdf#page=118) · [Night loading photographs, page 4](https://railway-news.com/wp-content/uploads/2025/08/Rail-Presentation-INPS.pdf#page=4) · [End door and coupler, end-on photograph](https://commons.wikimedia.org/wiki/File:Autorack_end,_2-level.jpg)

**Ground.** PR #928 removed the terrain pass that painted the rails. At the 78 m camera, the three closest parallel service lanes are 11.1, 13.9 and 24.6 m from the car’s target. They match OSM service ways 871673965, 871673953 and 871673946. The brown bands came from the road strokes on the apron. The lanes now use a worn-concrete colour close to the surrounding slab and retain their mapped widths and alignments. The underpass ballast and open aggregate at the yard edge keep their existing paint. [Nearest service lane](https://www.openstreetmap.org/way/871673965) · [Middle lane](https://www.openstreetmap.org/way/871673953) · [Outer lane](https://www.openstreetmap.org/way/871673946)

**Deploy.** Run `pnpm data:bake` for the terrain paint and downtown street cache, rebuild the Worker assets with `pnpm build`, then publish with `pnpm deploy` after the coordinator’s release go.

## Matched checks

Each entry runs from main at `570723138` to the release 45 geometry. Both checkouts staged their row data, grades and bakes before building. High and Low used the same 78 m camera at `cam=2355,206,58,77,78`, east enabled and the clock paused at 14:00 or 22:00 Eastern on 20 November 2026. The daylight broadside is `cam=2369,201,-16,86,40`. The opposite gable uses `cam=3338,-70,-108,77,78`.

| Camera | Draws | Programs | Triangles | Geometry, MiB |
|---|---:|---:|---:|---:|
| Default High day | 193 → 193 | 95 → 95 | 3,852,368 → 3,852,368 | 208.9 → 208.9 |
| Default High night | 222 → 222 | 95 → 95 | 3,862,145 → 3,862,145 | 208.9 → 208.9 |
| Board High day | 431 → 431 | 93 → 93 | 6,756,332 → 6,756,332 | 212 → 212 |
| Board High night | 482 → 482 | 93 → 93 | 7,158,388 → 7,157,996 | 212 → 212 |
| 78 m High day | 38 → 38 | 95 → 95 | 704,263 → 702,857 | 240.6 → 240.6 |
| 78 m High night | 52 → 52 | 95 → 95 | 704,280 → 702,874 | 240.6 → 240.6 |
| 78 m Low day | 29 → 29 | 80 → 80 | 321,939 → 323,715 | 150.4 → 150.4 |
| 78 m Low night | 29 → 29 | 80 → 80 | 321,939 → 323,715 | 150.4 → 150.4 |
| 380 m Low apron | 51 → 51 | 79 → 79 | 757,512 → 759,288 | 145.8 → 145.8 |

Low east-walk peaks in three runs per build were [350, 350, 350] → [351, 350, 350] MiB. Median peak heap was **350 → 350 MiB**, and peak geometry was **174.6 → 174.6 MiB**. The route ends in east S3. The 78 m and apron views mount the Hulsey cars in S9.

I checked both end gables at native resolution on High and Low, and enlarged the night frames. The roof seams are continuous. The shaded end reads mostly in silhouette at night. The daylight broadside shows wheels, open clearance between the trucks and both opposing knuckles. The parked and moving placement systems retain their existing 0.3 m coupler spacing. [Day](../log/yard-cars-2/day.jpg) · [Night](../log/yard-cars-2/night.jpg) · [Enlarged end seams](../log/yard-cars-2/ends.jpg) · [Trucks and couplers](../log/yard-cars-2/trucks.jpg)

Local `pnpm test` passed 20 Rust, 41 pipeline, 2,392 web and 10 Worker tests, with two existing web skips. The production build generated 253 share entries. The existing railhead test verifies both trucks on all 37 parked cars at both tiers. Codex gpt-6.2-astra at low effort reviewed the implementation once before the #942 rebase. The application patch is identical after rebasing. The new tests cover the downtown and Brookwood renderers and fail when their paint assignments are removed. The build log now links to the committed daylight comparison.

The coordinator owns the release 45 merge decision.
