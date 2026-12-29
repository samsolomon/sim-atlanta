# Gulch slab lawns at the true aerial scale (Refs #1397)

Branch `samsolomon/gulch-aerial`. Not pushed.

## What was wrong
The slab is live: `slab.on` defaults to true (`web/src/city/city.ts`, only `?slab=off` turns it off), the live ground
manifest matches the fixture's `gridSha256`, and the deployed bundle held the old lawns.
`gulch_slab.py` asked for 510 m north to south and the server sent 613 m (stretch 1.203 about z -345; east to west exact).

| Lawns | Error on the ground |
|---|---|
| North strip (four beds) | 20 m south. 0 to 2% of the drawn area was really planted |
| Park lawn | 4 m on average, up to 15 m |
| South triangle | 11 m north, up to 18 m. Its west end also needs the scan-notch area in the lawn step |
| South strip | 18 m north, up to 23 m |

Measured with the deck's footprint standing in for the lidar mask (it reproduces the live lawns at 0.86 overlap).
No walls are mapped in OpenStreetMap here; mapped walks and the aerial agree with the corrected lawns.
Pictures: `docs/log/gulch-aerial/measure-overlay.jpg`, `lawns-on-aerial.jpg` (USDA NAIP, 2023-10-08, public domain).

## Change
- `pipeline/scripts/aerial.py`: the shared pinned fetch (square pixels in degrees; stops if an edge is over 0.5 m off;
  checked before caching). `test_aerial.py` repeats the over-wide case and runs in `pnpm test`.
- The lawn step now includes the notch the deck already closes (`lawn_corner`); without it the south triangle lost
  about 27 m of its west side.
- `gulch_slab.py` uses it. The four north and two south lawn seeds moved with the true positions.
- `gulch-slab.json`: only `lawn` changed. `slabs`, `gridSha256` and `sources` are identical.
  The old script, run on the old picture with the same inputs, gave the committed file byte for byte.

## Price
Low and High: 0 triangles, 0 draws, 0 programs, 0 textures. The lawns are paint on the deck's existing ground map.
The fixture grows by about 400 bytes.

## Release
The fixture is committed, so no data download and no `gulch_slab.py` run. It is inside `web/src`, so the baked
downtown streets' fingerprint changes: run `pnpm data:bake`, rebuild `web/dist`, redeploy.

## Re-running gulch_slab.py
It needs `data/raw/lost-deck/surface.npz` (lidar scan). This run used the copy in the earlier Gulch slab batch folder.

## Every fetch from an image server
| File | Asked size | Returned extent | Feeds |
|---|---|---|---|
| `pipeline/scripts/gulch_slab.py` (before) | 1100 x 850 | 660 x 613 m for 660 x 510 | live. Moved to `aerial.py` |
| `pipeline/scripts/gulch_slab.py` (now) | 1588 x 1020 | within 0.1 m | live |
| `pipeline/prototypes/mall-paving/trace.py` (branch `samsolomon/mall-paving`) | computed | checked to 0.5 m | strip (off). Not edited; it can adopt `aerial.py` |
| `pipeline/prototypes/ga400/lanes.json` | a source name only, no request | not applicable | lanes read by hand |
| `pipeline/scripts/king_memorial_context.py` crowns (URL in `docs/log/ui/king-memorial-board/README.md`) | 800 x 360 | exact | live |
| `web/src/city/marchon-parking.ts` (same README) | 780 x 720 | exact | live |

No other code requests a picture. 73 export links in docs were read back with `f=json`. These came back more than
1.5 m wider than asked. They are reference views that people read by eye, so any position measured on one by its
asked box may be off. **None of the geometry drawn from them was checked.** The links were left as they were.

| Doc | Asked size | Asked | Returned |
|---|---|---|---|
| `docs/connector-south-survey.md` | 1000 x 1000 | 277 x 306 m | 306 x 306 m |
| `docs/handoffs/armour-shop.md` | 1600 x 850 | 666 x 311 m | 666 x 425 m |
| `docs/handoffs/hulsey-underpass.md` | 650 x 650 | 106 x 139 m | 139 x 139 m |
| `docs/handoffs/sonnet-malls-phipps.md` | 1540 x 1345 | 647 x 567 m | 647 x 680 m |
| `docs/landmarks/skatepark.md` | 850 x 575 | 130 x 90 m | 130 x 106 m |
| `docs/landmarks/skatepark.md` | 850 x 740 | 190 x 165 m | 190 x 199 m |
| `docs/log/ui/candler-hotel/README.md` | 920 x 820 | 178 x 174 m | 195 x 174 m |
| `docs/log/ui/central-library/README.md` | 900 x 980 | 135 x 151 m | 139 x 151 m |
| `docs/log/ui/hyatt-polaris/README.md` | 920 x 820 | 170 x 170 m | 191 x 170 m |
| `docs/log/ui/trail-planting/path/README.md` | 1100 x 720 | 314 x 156 m | 314 x 206 m |
| `docs/midtown-marta.md` | 700 x 600 | 139 x 122 m | 143 x 122 m |
| `docs/midtown-skyline.md` | 900 x 900 | 240 x 240 m | 240 x 289 m |
| `docs/midtown-skyline.md` | 800 x 800 | 220 x 220 m | 220 x 265 m |
| `docs/seventeenth-street.md` | 990 x 560 | 370 x 211 m | 374 x 211 m |
| `docs/handoffs/sonnet-malls-lenox.md` | 1640 x 1575 | 684 x 656 m | 684 x 790 m |

Also off by 0.5 to 1.5 m: `docs/handoffs/hulsey-rail.md` (0.9 m), `docs/landmarks/hulsey-yard.md` (0.9 m), `docs/landmarks/new-realm-brewing.md` (0.63 m), `docs/log/ui/georgia-pacific/README.md` (0.93 m), `docs/log/ui/mangum-ground/README.md` (0.97 m), `docs/log/ui/state-farm-arena/README.md` (0.63 m), `docs/log/ui/trail-planting/path/README.md` (0.82 m).

Unmerged `i85-gap` handoff (commit 91c5b1ffe): asks NAIPPlus for about 555 x 400 m at 1200 x 864 (bboxSR 4326, imageSR 3857). The server answered 504, so the returned extent was not read.

## Stills
`docs/log/gulch-aerial/city-before-after.jpg`: City, Low and High, 2026-11-20 13:00, camera (-630, -385), bearing 0,
tilt 20, 520 m, interface hidden. Another source to compare with:
[Esri World Imagery of the same ground](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.399496,33.755609,-84.397225,33.758307&bboxSR=4326&imageSR=4326&size=1010,1200&format=jpg&f=image)
(Nearmap, captured 2025-10-23; looked at only, not committed; the server returned the asked extent).

The two southern lawns are mostly below the frame; `lawns-on-aerial.jpg` shows them. These stills were rendered at
`3abfb4622`, before the south triangle's west end was added, so their bottom-left edge is out of date. A wider
re-shoot (camera (-630, -345), 660 m) waits for the Studio lock.

## Checks
- `slab.test.ts` and `gulch-sections.test.ts` (39), `test_aerial.py` (2), and `CHECK_STRIP_OFF=1` `build:app` passed.

## Not checked
- Night stills (the change is flat ground paint), the full `pnpm test`, `pnpm test:perf`, and a phone.
- Whether anything drawn from the over-wide doc links is misplaced.
- The review is the lead's to run.
