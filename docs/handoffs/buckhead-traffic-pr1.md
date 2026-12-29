# Buckhead traffic paths · 29 December 2026

Refs #1309, #1244. Traffic foundation owns `samsolomon/traffic-pr1` from `b6860ca42`. The coordinator handles review and publication. Rebuild the web app. No strip bake or new pin. Only the contract test imports the catalogue so far. The eventual consumer belongs behind `__CITY_STRIP__`.

The [catalogue](../../web/src/city/tiles/traffic-paths.json) has 390 road sections, including 45 bridge and 5 tunnel sections, 2,552 walking, cycling and parking paths and 104 mapped signal nodes. Sidewalks total 84,411 m and aisles 53,122 m. The file costs 725,115 bytes or 227,859 gzip bytes, above the plan's estimate. No render work or visitor requests. The [rejection list](buckhead-traffic-rejected.csv) covers 4,103 sections outside the traffic classes and 148 without compatible HPMS coverage.

Each identifier ends in the zero-based part after grade splitting and clipping. Positions are metres east and south of Five Points. Overture direction follows the point order. HPMS 2024 AADT is a reported corridor total for density only. Facility 2 includes both directions even where two Overture lines represent the road. Split it once. Hourly and directional allocation is inferred. Cars and signal timing are illustrative. Decks, cuts and ramps need the owner's drawn geometry before use. The archive's ground label alone cannot rule out a cut.

The six PR 4 roads have 27,081 m of matched ground line before excluding cuts and checking connectivity. This includes both sides of divided roads. Lenox contributes 5,162 m of ground. Including decks and cuts, 5,390 m of the plan's roughly 5.7 km matched, leaving 258 m rejected. The tertiary stretches now qualify by name. The 34,800 figure applies to Lenox Road proper. HPMS route 141CO reports 9,430 or 53,100 on the Buckhead Loop stretches.

Review round 1 recovered the missing freeway direction. GA 400 has 3,974 m northbound and 2,777 m southbound. I-85 has 1,940 m northbound and 1,363 m southbound. Another 2,649 m and 654 m respectively remain unmatched. These are section lengths by signed travel direction, including bridges. Neither direction has a guaranteed continuous route. Never bridge a rejected gap by guessing.

## Reproduce

Run `python pipeline/scripts/strip_traffic.py data/raw/traffic` with Shapely 2 and these three cached inputs. Upstream refreshes can change the output.

- Copy the pinned 2026-11-18.0 Overture roads to `roads.geojson`. The producer checks the archive digest.
- Use `arterials.hpms_segments` with `arterials.RAW` set to that directory, a fresh cache and bounds −1000, −11300, 3500, −6500. The [FHWA extract](https://services.arcgis.com/xOi1kZaI0eWDREZv/ArcGIS/rest/services/HPMS_National_Current/FeatureServer/0) had 781 sections. SHA-256 of `hpms_downtown.json` was `030fd30a363f70e4fa5381e2125d7124a35b32a0010a78dd0c9999315f1204ed`. The nearest compatible line within 15 m and 20° (60 m across divided freeway medians only for a matching mainline route number with a two-way total) votes by length. One route, volume and facility combination must cover at least 60%.
- Save [Overpass](https://overpass-api.de/api/interpreter) query `[out:json][timeout:25];node["highway"="traffic_signals"](33.812,-84.403,33.856,-84.353);out body;` as `signals.json`. The 2026-12-29 08:15:49 UTC extract contained 105 nodes before clipping. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

All four focused contract tests passed. The ground bake passed six checks and skipped the optional tile bake. The strip-off build passed with zero leaks in 45 outputs. All eight combined join checks passed on the current [strip pin](strip-repin.md). No visual change, phone test or performance measurement.

| Tier | UTC month | Route | Peak bytes | Triangles | Draws |
|---|---|---|---:|---:|---:|
| low | 2027-03 | R16 | 100,240,954 | 1,474,648 | 207 |
| low | 2027-03 | S1/S2 | 93,487,083 | 1,480,281 | 186 |
| low | 2026-12 | R16 | 100,240,954 | 1,474,648 | 207 |
| low | 2026-12 | S1/S2 | 93,463,979 | 1,443,429 | 185 |
| high | 2027-03 | R16 | 194,851,642 | 2,424,199 | 207 |
| high | 2027-03 | S1/S2 | 180,138,983 | 1,835,868 | 149 |
| high | 2026-12 | R16 | 194,851,642 | 2,279,279 | 207 |
| high | 2026-12 | S1/S2 | 180,077,575 | 1,829,279 | 149 |

Keep at least 145,791,677 bytes for High spring S1/S2 even if the overlap did not recur.
