# Tile spike (scaling plan v3, increment 0)

Branch `samsolomon/tile-spike` (throwaway; nothing merges). Owner: the tile-spike agent. Plan:
`docs/scaling-plan-v3.md` on `samsolomon/stream-plan`, §6 increment 0. Evidence is in
`docs/log/tile-spike/` (stills, contact sheets, raw JSONL and the A16 notes).

## Verdict: two stop rows tripped on the A16

1. **Frame rate on release 35's east walk (stop).** Early-start tiles run at 26.7, 22.2 and
   24.1 fps. The same build without tiles runs at 85.3, 86.4 and 85.8 (A16, coordinator,
   df13c6460). That is about 70% under, and below 30 fps, so it trips both halves of the stop.
   Geometry was 68–71 MB with 13–31 draws, so the cost isn't draws or memory. **The cause is
   not yet attributed** (see "Open" below).
2. **First coloured frame on the A16 (stop at 8 s).** From tile start to the first tile frame
   takes 7.3–9.5 s on the routes and 12.4–14.8 s at the park and 1 km cameras. From
   navigation it is 17.9–25.5 s, because the harness builds today's board first to take its
   materials. Even the tile part alone passes 8 s at the cameras.

The worst gaps after first colour are also at or over the 400 ms stop in early-start mode: pan
289–433 ms and zoom 422–600 ms. With a late start the pan reads 111–122 ms, so most of that is
the harness's board still mounting under the route.

Everything on the Studio passes, including Low at 6×. The phone's failure modes (CPU or GPU
per frame, start-up) are the ones the throttle can't show.

## Builds

| Build | Commit | What changed |
|---|---|---|
| a | 647a38829 | First A16 build. Board-edge clip planes hid most tile buildings: **its fps readings are invalid** |
| c | bc74b47ea | Keep-all clip planes, tree bounds, lazy forms restripped, no glow at L2–5 |
| f | df13c6460 | `&spikeearly=1` (tile tree starts at City's `ready`); materials drawn once before harvest |
| g | ec0b28fa7 + 933d0ad0c | Ancestors free once a cut tile is faded in; cache capped at the budget; forced upload uses the tiles' own materials; zero normals fixed |

Studio rows below are build g unless marked.

## The go/stop table

| Row | Go if | Stop if | Result | Verdict |
|---|---|---|---|---|
| Opener test | No blink difference at the 3 opening shots + Show full board | A difference at K 1.25 Low / 2.5 High | **Not run** (see Open) | — |
| Low live heap peak | ≤ 300 MB | > 330 | Rungs 199–206 MB; routes 216–289 MB (pan night peak 289, g) | Go |
| Low geometry without cache | ≤ 150 MB | > 165 | 74–112 MB *with* the cache at every rung; routes 122–132 | Go |
| Low triangles | ≤ 1.5M | — | ≤ 0.98M (10 km rung) | Go |
| A16 fps at release 35's cameras | within 10% | > 25% under or < 30 fps | Park cam 73.6–75.1 vs 51.2–51.9 (+44%); **east walk 22–27 vs 85–86** (f) | **Stop** |
| High draws at night | ≤ 470 | > 495 | ≤ 349 (3 km rung); routes ≤ 176 | Go |
| High geometry | ≤ 250 MB | > 275 | Rungs 180–237; routes 231–258 (g). Build f read 298 on the night zoom (coarse parents pinned + 40 MB cache headroom), fixed in g | Go (target hit on routes only after the fix) |
| High textures | ≤ 750 MB | > 890 | perf's 772 MB counts today's board ground maps (406) and post (330), not tile maps. Tile maps: ≤ 62 MB selected, 175–266 MB held with cache | Go on tiles' own share; perf's total doesn't measure the tile world |
| No new programs | none | any | At the 1 km camera every program the tiles link also exists on today's board (97 vs 98 unique). Rungs read Low 82–83 and High 98–99 against 81/96 for today's board measured on the route, not at the same rung views, so equality at every rung isn't shown. Build f added 3–4 (forced-upload override), fixed in g | Go at 1 km; unproven elsewhere |
| Longest task at 6× | ≤ 100 ms | > 250 | Routes 0–79 ms (f, g); settled rungs 0. The one-time strip of today's board is 361–662 ms at 6× (harness) | Go for tiles; strip is harness cost |
| A16 worst gap, pan and east walk | ≤ 150 ms | > 400 | Pan early 289–433 (two runs at 400/433), late 111–122 (c: 122–200). Zoom early 422/600 | **At/over the stop in early mode**; go-ish in late mode |
| A16 first coloured frame | ≤ 5 s | > 8 s | Nav→colour 17.9–25.5 s; tile start→colour 7.3–14.8 s | **Stop** |
| A16 coarse to fine | ≤ 3 s | > 8 s | Studio p95 0.7–1.9 s Low, 2.8–3.1 s High. A16: read from the coordinator's JSONL (pending) | Go on the Studio |
| Release after upload; lost context | works on Safari and Chrome | can't | Chrome: 100% of arrays released (Studio and A16). Lost context recovers: 2.8 s Studio, 10.4 s A16. **Safari not tested** | Go on Chrome |
| L0 sample packs ≤ 0.4 MB gz on Low | bake all | larger | Tower 1.15, house 1.86, mixed 0.41, landmark 3.99, park 1.04 MB | Larger: L0 tiles build in a Worker |
| Downtown builds headless in Node | yes | needs a browser | Needs a browser (landmarks and the ground map use `document.createElement('canvas')`). Headless Chrome: board build about 110 s, then about 3 s per form for 40 leaves; bake 9 s | Needs a browser |
| Ground map in a Worker | Chrome and Safari match | doesn't | Chrome: Worker paint identical to the page pixel for pixel; 18 ms per leaf Studio, 333 ms on the A16. Safari not tested | Go on Chrome |

### Other measurements asked for

- **Bytes fetched per rung** (Low, one load, rung after rung): 300 m 1.1 MB, 1 km 11.1, 3 km
  1.2, 10 km 4.8, square 0. High: 0, 0, 53.9, 28.1, 0 (High's start had already loaded the near
  rungs). Wire total per route 317–362 MB on High, mostly refetches after eviction.
- **Time to settle** after a rung jump: 2.05–2.15 s at every rung, both tiers.
- **Interchange tiles** (asked by the planner): max High L0 merged 13.9 MB; leaf 39,34 is
  12.45 MB, under the 16 MB level 0 cap.
- **Phase trail** (Low 6×, Studio, build f/g early): ready about 6.5 s, tile start 6.6 s, first
  tile colour +2.1–2.5 s. Neither terrain nor street paint is baked into a new path: tiles carry
  today's ground maps as webp per leaf, painted by City's own painter.
- **Heap kept vs released:** see Open.
- **Agents** at their caps: people 150/300 and cars 72/180 (Low/High) within 1 and 2.7 km on
  Low, 2.5 and 6 km on High, on made-up paths over drawn L0 tiles.

## Stills

`docs/log/tile-spike/sheet-B.jpg` and `sheet-A.jpg` are contact sheets: rows are Low day,
Low night, High day and High night; columns are 300 m, 1 km, 3 km, 10 km and the whole square.
The full stills are in `stills-B/` and `stills-A/`.

Known faults in them:

- **High night, 1 km and beyond, is blown out to white.** Today's board at the same camera is
  clean (`night1km-base.jpg`), and so is mounted mode. It was already in build d
  (`cmp-old-new.jpg`). Not caused by zero normals (fixed; no change), tile transparents, the far
  plane, or any single tile material key. Hiding the hemisphere light darkens it, so it is a
  lit surface or the bloom feeding on one. **Unexplained; these four stills don't show the
  real look.**
- **Brown and black slabs at 10 km** (both tiers) are level 1 and 3 tiles: TODO cause.
- **White boxes floating at Low 3 km**: TODO cause.
- Look A's white model at level ≥ 3 shows as intended in `sheet-A.jpg`.

## Revised §3.3 (what the spike changes)

TODO

## Open

- East walk attribution: TODO.
- Opener test: TODO.
- Heap with arrays kept: TODO.

## Next action

The coordinator holds the stop. The planner decides what changes.
