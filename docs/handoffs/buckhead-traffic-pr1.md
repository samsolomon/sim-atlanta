# Buckhead traffic paths · 29 December 2026

Refs #1309, #1244. Traffic foundation owns `samsolomon/traffic-pr1` from `b6860ca42`. The coordinator handles review and publication. Rebuild the web app. No strip bake or new pin. Only the contract test imports the catalogue so far. The eventual consumer belongs behind `__CITY_STRIP__`.

The [catalogue](../../web/src/city/tiles/traffic-paths.json) has 339 road sections, including 39 bridge and 3 tunnel sections, 2,552 walking, cycling and parking paths and 104 mapped signal nodes. Sidewalks total 84,411 m and aisles 53,122 m. The file costs 708,644 bytes or 224,055 gzip bytes, above the plan's estimate. No render work or visitor requests. The [rejection list](buckhead-traffic-rejected.csv) covers 4,140 sections outside the traffic classes and 162 without compatible HPMS coverage.

Each identifier ends in the zero-based part after grade splitting and clipping. Positions are metres east and south of Five Points. Overture direction follows the point order. HPMS 2024 AADT is a reported corridor total for density only. Facility 2 includes both directions even where two Overture lines represent the road. Split it once. Hourly and directional allocation is inferred. Cars and signal timing are illustrative. Decks, cuts and ramps need the owner's drawn geometry before use. The archive's ground label alone cannot rule out a cut.

The six PR 4 roads have 24,331 m of matched ground line before excluding cuts and checking connectivity. This includes both sides of divided roads. Lenox contributes only 2,412 m. Never bridge a rejected gap by guessing.

## Reproduce

Run `python pipeline/scripts/strip_traffic.py data/raw/traffic` with Shapely 2 and these three cached inputs. Upstream refreshes can change the output.

- Copy the pinned 2026-11-18.0 Overture roads to `roads.geojson`. The producer checks the archive digest.
- Use `arterials.hpms_segments` with `arterials.RAW` set to that directory, a fresh cache and bounds −1000, −11300, 3500, −6500. The [FHWA extract](https://services.arcgis.com/xOi1kZaI0eWDREZv/ArcGIS/rest/services/HPMS_National_Current/FeatureServer/0) had 781 sections. SHA-256 of `hpms_downtown.json` was `030fd30a363f70e4fa5381e2125d7124a35b32a0010a78dd0c9999315f1204ed`. The nearest compatible line within 15 m and 20° votes by length. One route, volume and facility combination must cover at least 60%.
- Save [Overpass](https://overpass-api.de/api/interpreter) query `[out:json][timeout:25];node["highway"="traffic_signals"](33.812,-84.403,33.856,-84.353);out body;` as `signals.json`. The 2026-12-29 08:15:49 UTC extract contained 105 nodes before clipping. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

All three focused contract tests passed. The Studio build is queued. Strip-off and combined join results remain pending. No visual change, phone test or performance measurement.
